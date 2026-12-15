#!/usr/bin/env bash
# Reset the disposable Playwright database and start its Neon HTTP proxy.
#
# Only `yowrealty_e2e` is touched. The developer database (`yowrealty`) and the
# normal `neon-proxy` on port 4454 are left alone. The Playwright webServer runs
# this before `db:migrate` and `db:seed`.
set -euo pipefail

E2E_DB="${E2E_DB_NAME:-yowrealty_e2e}"
E2E_PROXY_PORT="${YOW_NEON_PROXY_E2E_PORT:-4455}"

if [[ ! "$E2E_DB" =~ ^[a-z_][a-z0-9_]*$ ]]; then
  echo "E2E_DB_NAME must be a simple lowercase Postgres identifier." >&2
  exit 1
fi

# Stop the e2e proxy first so it cannot hold a connection open while the
# database is dropped. A missing container is fine on the first run.
docker compose stop neon-proxy-e2e >/dev/null 2>&1 || true

docker compose up -d --wait postgres

# Terminate any stale e2e sessions (e.g. a previous test run), then recreate the
# database from scratch so migrations and the seed start clean.
docker compose exec -T postgres psql -U yow -d postgres -v ON_ERROR_STOP=1 \
  -c "select pg_terminate_backend(pid) from pg_stat_activity where datname = '${E2E_DB}' and pid <> pg_backend_pid();" \
  >/dev/null
docker compose exec -T postgres psql -U yow -d postgres -v ON_ERROR_STOP=1 \
  -c "drop database if exists \"${E2E_DB}\";" \
  >/dev/null
docker compose exec -T postgres createdb -U yow "${E2E_DB}"

docker compose up -d --wait neon-proxy-e2e

echo "Prepared ${E2E_DB} and neon-proxy-e2e on port ${E2E_PROXY_PORT}."
