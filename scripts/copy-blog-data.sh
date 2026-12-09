#!/usr/bin/env bash
#
# Copy blog content from the local Docker Postgres into another database
# (normally the Neon database behind production).
#
# Only `public.blog_posts` is needed. Blog media does not live in Postgres:
# `cover_image_url` stores an R2 storage key, and the Markdown bodies contain
# absolute URLs under NEXT_PUBLIC_MEDIA_BASE_URL. Local and production read the
# same R2 bucket, so moving the rows is enough for the images to resolve.
#
# Usage:
#   scripts/copy-blog-data.sh dump
#   scripts/copy-blog-data.sh migrate <target-url>
#   scripts/copy-blog-data.sh apply <target-url> [--replace]
#   scripts/copy-blog-data.sh verify <target-url> [--check-r2]
#
# `apply` is additive by default: target rows with the same id or slug are
# replaced, while rows that exist only on the target are kept. Pass `--replace`
# to truncate blog_posts first and make the target an exact copy of local.
#
# `migrate` runs `npm run db:migrate` with DIRECT_URL pointed at the target.
# The target must have the blog migrations (0019 + 0020) before `apply` works.
#
# Environment:
#   CONFIRM=yes              required for migrate/apply
#   ALLOW_NON_NEON=yes       allow a non-Neon target (local rehearsal)
#   SKIP_BACKUP=yes          skip the automatic full target backup
#   LOCAL_PG_CONTAINER       default: yow-postgres
#   LOCAL_PG_USER            default: yow
#   LOCAL_PG_DB              default: yowrealty
#   OUT_DIR                  default: .data
set -euo pipefail

CONTAINER="${LOCAL_PG_CONTAINER:-yow-postgres}"
LOCAL_USER="${LOCAL_PG_USER:-yow}"
LOCAL_DB="${LOCAL_PG_DB:-yowrealty}"
OUT_DIR="${OUT_DIR:-.data}"
DUMP_FILE="$OUT_DIR/local-blog-posts.sql"
APPLY_FILE="$OUT_DIR/local-blog-posts.apply.sql"

die() {
  echo "error: $*" >&2
  exit 1
}

log() {
  echo "==> $*" >&2
}

redact_url() {
  sed -E 's#(://)[^@/]+@#\1<redacted>@#' <<<"$1"
}

require_container() {
  docker inspect "$CONTAINER" >/dev/null 2>&1 ||
    die "local Postgres container '$CONTAINER' is not running (try: docker compose up -d postgres)"
}

psql_local() {
  docker exec -i "$CONTAINER" psql -U "$LOCAL_USER" -d "$LOCAL_DB" \
    -v ON_ERROR_STOP=1 "$@"
}

target_psql() {
  local url="$1"
  shift
  # The client runs inside the Postgres container, so host-loopback URLs must
  # go through the Docker host. This matters only for local rehearsals.
  url="${url/127.0.0.1/host.docker.internal}"
  url="${url/localhost/host.docker.internal}"
  docker exec -i "$CONTAINER" psql "$url" -v ON_ERROR_STOP=1 "$@"
}

read_env_value() {
  local key="$1"
  local file line
  for file in .env.local .env; do
    [[ -f "$file" ]] || continue
    line="$(grep -E "^${key}=" "$file" | tail -n 1 || true)"
    if [[ -n "$line" ]]; then
      printf '%s' "${line#*=}" | sed -E 's/^"(.*)"$/\1/; s/^'"'"'(.*)'"'"'$/\1/' | sed 's/[[:space:]]*$//'
      return 0
    fi
  done
  return 1
}

require_confirm() {
  local url="$1"
  if [[ "${ALLOW_NON_NEON:-}" != "yes" ]]; then
    grep -qE 'neon\.tech|neon\.build' <<<"$url" ||
      die "target does not look like Neon: $(redact_url "${url%%\?*}") (set ALLOW_NON_NEON=yes for a rehearsal)"
  fi
  [[ "${CONFIRM:-}" == "yes" ]] ||
    die "refusing to write without CONFIRM=yes (target: $(redact_url "${url%%\?*}"))"
}

preflight_local() {
  require_container

  local count
  count="$(psql_local -Atc 'select count(*) from public.blog_posts;')"
  [[ "$count" -gt 0 ]] || die "local public.blog_posts is empty; nothing to copy"

  local placeholders
  placeholders="$(psql_local -Atc "
    select count(*) from public.blog_posts
    where body_en like '%{{IMAGE_%' or body_vi like '%{{IMAGE_%';")"
  [[ "$placeholders" == "0" ]] ||
    die "$placeholders local post(s) still contain {{IMAGE_n}} placeholders; run the blog media import first"

  local local_paths
  local_paths="$(psql_local -Atc "
    select count(*) from public.blog_posts
    where cover_image_url like '/%'
       or body_en like '%/uploads/%'
       or body_vi like '%/uploads/%';")"
  [[ "$local_paths" == "0" ]] ||
    die "$local_paths local post(s) reference local /uploads paths; import those images to R2 first"

  local missing_covers
  missing_covers="$(psql_local -Atc "
    select count(*) from public.blog_posts where cover_image_url = '';")"
  if [[ "$missing_covers" != "0" ]]; then
    log "warning: $missing_covers local post(s) have no cover image"
  fi

  local media_base
  media_base="${NEXT_PUBLIC_MEDIA_BASE_URL:-$(read_env_value NEXT_PUBLIC_MEDIA_BASE_URL || true)}"
  if [[ -n "$media_base" ]]; then
    local host other_hosts
    host="${media_base#*://}"
    host="${host%%/*}"
    other_hosts="$(psql_local -Atc "
      with refs as (
        select unnest(regexp_matches(body_en || ' ' || body_vi, 'https?://[^)[:space:]\"]+', 'g')) as url
        from public.blog_posts
      )
      select distinct split_part(split_part(url, '//', 2), '/', 1)
      from refs
      where split_part(split_part(url, '//', 2), '/', 1) like '%.r2.dev'
        and split_part(split_part(url, '//', 2), '/', 1) <> '$host'
      order by 1;")"
    if [[ -n "$other_hosts" ]]; then
      die "blog bodies reference an R2 host other than $host: $other_hosts"
    fi
  fi
}

build_dump() {
  mkdir -p "$OUT_DIR"
  preflight_local

  log "dumping public.blog_posts from $CONTAINER/$LOCAL_DB"
  docker exec "$CONTAINER" pg_dump -U "$LOCAL_USER" -d "$LOCAL_DB" \
    --data-only --no-owner --no-privileges --table=public.blog_posts \
    >"$DUMP_FILE"

  [[ -s "$DUMP_FILE" ]] || die "dump is empty"
  grep -q '^COPY public\.blog_posts ' "$DUMP_FILE" ||
    die "dump is missing public.blog_posts data"

  log "dump: $DUMP_FILE ($(du -h "$DUMP_FILE" | cut -f1))"
  psql_local -c "
    select status, count(*) from public.blog_posts group by 1 order by 1;" >&2
}

build_apply_file() {
  local mode="$1"
  [[ -f "$DUMP_FILE" ]] || die "missing $DUMP_FILE; run 'dump' first"

  {
    cat <<'SQL'
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL statement_timeout = 0;

-- Stage the local rows so the load is one atomic operation.
CREATE TEMP TABLE _blog_import (LIKE public.blog_posts INCLUDING DEFAULTS)
  ON COMMIT DROP;

-- Preserve created_at/updated_at even if a future trigger is added.
ALTER TABLE public.blog_posts DISABLE TRIGGER USER;
SQL

    # pg_dump emits: COPY public.blog_posts (...) FROM stdin;
    # Load those bytes into the staging table instead.
    sed 's/^COPY public\.blog_posts /COPY pg_temp._blog_import /' "$DUMP_FILE"

    cat <<'SQL'

SET search_path = public, pg_temp;
SQL

    if [[ "$mode" == "replace" ]]; then
      cat <<'SQL'
-- Exact mirror of local: discard every target row first.
TRUNCATE TABLE public.blog_posts;
SQL
    else
      cat <<'SQL'
-- Replace only the rows this dump owns: same primary key (post edited
-- locally) or same slug (post created independently on both sides). Posts
-- that exist only on the target are kept.
DELETE FROM public.blog_posts t
USING pg_temp._blog_import i
WHERE t.id = i.id OR t.slug = i.slug;
SQL
    fi

    cat <<'SQL'

INSERT INTO public.blog_posts
SELECT * FROM pg_temp._blog_import;

ALTER TABLE public.blog_posts ENABLE TRIGGER USER;
COMMIT;
SQL
  } >"$APPLY_FILE"

  log "wrote $APPLY_FILE"
}

target_preflight() {
  local url="$1"
  local has_table
  has_table="$(target_psql "$url" -Atc "
    select to_regclass('public.blog_posts') is not null;")"

  if [[ "$has_table" != "t" ]]; then
    die "target is missing public.blog_posts. Apply migrations first:
  scripts/copy-blog-data.sh migrate <target-url>
  # or: DIRECT_URL='<target-url>' npm run db:migrate"
  fi

  local category_check
  category_check="$(target_psql "$url" -Atc "
    select pg_get_constraintdef(oid)
    from pg_constraint
    where conrelid = 'public.blog_posts'::regclass
      and conname = 'blog_posts_category_check';")"

  [[ "$category_check" == *"'projects'"* ]] ||
    die "target blog_posts is missing migration 0020 (news/projects categories). Run 'migrate' first."

  if [[ "$(docker inspect -f '{{.State.Running}}' "$CONTAINER" 2>/dev/null || true)" == "true" ]]; then
    local local_columns target_columns
    local_columns="$(psql_local -Atc "
      select string_agg(column_name, ',' order by ordinal_position)
      from information_schema.columns
      where table_schema = 'public' and table_name = 'blog_posts';")"
    target_columns="$(target_psql "$url" -Atc "
      select string_agg(column_name, ',' order by ordinal_position)
      from information_schema.columns
      where table_schema = 'public' and table_name = 'blog_posts';")"
    [[ "$local_columns" == "$target_columns" ]] ||
      die "blog_posts columns differ between local and target; run migrations first"
  else
    log "warning: local Postgres container '$CONTAINER' is not running; skipping column comparison"
  fi
}

backup_target() {
  local url="$1"
  if [[ "${SKIP_BACKUP:-}" == "yes" ]]; then
    log "SKIP_BACKUP=yes; skipping target backup"
    return
  fi

  local file="$OUT_DIR/prod-backup-$(date +%Y%m%d-%H%M%S).dump"
  local backup_url="${BACKUP_URL:-$url}"
  backup_url="${backup_url/127.0.0.1/host.docker.internal}"
  backup_url="${backup_url/localhost/host.docker.internal}"

  mkdir -p "$OUT_DIR"
  log "backing up target -> $file"
  docker run --rm postgres:18 pg_dump "$backup_url" -Fc >"$file"
  [[ -s "$file" ]] || die "backup is empty; aborting"
  log "backup: $file ($(du -h "$file" | cut -f1))"
}

verify_target() {
  local url="$1"
  local mode="${2:-}"

  local local_total target_total
  local_total="$(psql_local -Atc 'select count(*) from public.blog_posts;')"
  target_total="$(target_psql "$url" -Atc 'select count(*) from public.blog_posts;')"

  log "local rows: $local_total; target rows: $target_total"
  target_psql "$url" -c "
    select
      count(*) as posts,
      count(*) filter (where status = 'published') as published,
      count(*) filter (where status = 'published' and published_at is null) as published_without_date,
      count(*) filter (where cover_image_url = '') as missing_covers,
      count(*) filter (where cover_image_url like '/%') as local_cover_paths,
      count(*) filter (where body_en like '%{{IMAGE_%' or body_vi like '%{{IMAGE_%') as placeholders
    from public.blog_posts;" >&2

  local bad
  bad="$(target_psql "$url" -Atc "
    select count(*) from public.blog_posts
    where (status = 'published' and published_at is null)
       or cover_image_url like '/%'
       or body_en like '%{{IMAGE_%'
       or body_vi like '%{{IMAGE_%';")"
  [[ "$bad" == "0" ]] || die "target has $bad invalid blog row(s)"

  if [[ "$mode" == "replace" && "$local_total" != "$target_total" ]]; then
    die "replace import left $target_total target rows but local has $local_total"
  fi
  if [[ "$mode" == "merge" && "$target_total" -lt "$local_total" ]]; then
    die "merge import left $target_total target rows, fewer than the $local_total local rows"
  fi

  log "verification passed"
}

check_r2_media() {
  local base
  base="${NEXT_PUBLIC_MEDIA_BASE_URL:-$(read_env_value NEXT_PUBLIC_MEDIA_BASE_URL || true)}"
  [[ -n "$base" ]] || die "NEXT_PUBLIC_MEDIA_BASE_URL is not set"
  base="${base%/}"

  local urls_file results_file
  urls_file="$(mktemp)"
  results_file="$(mktemp)"
  trap 'rm -f "$urls_file" "$results_file"' RETURN

  {
    psql_local -Atc "
      select cover_image_url from public.blog_posts where cover_image_url <> '' order by 1;" |
      while IFS= read -r key; do
        [[ -n "$key" ]] || continue
        if [[ "$key" == http* ]]; then
          printf '%s\n' "$key"
        else
          printf '%s/%s\n' "$base" "${key#/}"
        fi
      done

    psql_local -Atc "
      with refs as (
        select unnest(regexp_matches(body_en || ' ' || body_vi, 'https?://[^ )\",]+', 'g')) as url
        from public.blog_posts
      )
      select distinct url
      from refs
      where url like '%r2.dev/%'
        and url ~ '\.(avif|webp|jpe?g|png)$'
      order by 1;"
  } | sort -u >"$urls_file"

  local total
  total="$(wc -l <"$urls_file" | tr -d ' ')"
  log "checking $total R2 media URL(s)"

  # shellcheck disable=SC2016
  xargs -P 8 -n 1 curl -sS -o /dev/null --max-time 20 \
    -w '%{http_code} %{url_effective}\n' <"$urls_file" >"$results_file" || true

  local failures
  failures="$(awk '$1 != 200' "$results_file" || true)"
  if [[ -n "$failures" ]]; then
    printf '%s\n' "$failures" >&2
    local count
    count="$(printf '%s\n' "$failures" | wc -l | tr -d ' ')"
    die "$count R2 media object(s) are missing or unreachable"
  fi

  log "R2 media check passed ($total URL(s))"
}

migrate_target() {
  local url="$1"
  require_confirm "$url"
  log "applying migrations to $(redact_url "${url%%\?*}")"

  DIRECT_URL="$url" npm run db:migrate
  target_preflight "$url"
}

apply_dump() {
  local url="$1"
  local mode="$2"

  require_confirm "$url"
  target_preflight "$url"
  build_dump
  build_apply_file "$mode"

  log "target before:"
  target_psql "$url" -c "
    select status, count(*) from public.blog_posts group by 1 order by 1;" >&2 || true

  backup_target "$url"

  log "importing (mode: $mode; single transaction, rolls back on error)"
  target_psql "$url" -f - <"$APPLY_FILE"

  verify_target "$url" "$mode"
}

command="${1:-}"
target="${2:-}"
option="${3:-}"

case "$command" in
  dump)
    build_dump
    ;;
  migrate)
    [[ -n "$target" ]] || die "usage: $0 migrate <target-url>"
    migrate_target "$target"
    ;;
  apply)
    [[ -n "$target" ]] || die "usage: $0 apply <target-url> [--replace]"
    [[ -z "$option" || "$option" == "--replace" ]] || die "unknown option: $option"
    mode="merge"
    [[ "$option" == "--replace" ]] && mode="replace"
    apply_dump "$target" "$mode"
    ;;
  verify)
    [[ -n "$target" ]] || die "usage: $0 verify <target-url> [--check-r2]"
    [[ -z "$option" || "$option" == "--check-r2" ]] || die "unknown option: $option"
    target_preflight "$target"
    verify_target "$target"
    [[ "$option" == "--check-r2" ]] && check_r2_media
    ;;
  *)
    sed -n '2,40p' "$0"
    exit 1
    ;;
esac
