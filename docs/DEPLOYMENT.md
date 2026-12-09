# Deployment

Target setup: **Vercel Hobby** behind **Cloudflare**, with **Neon Postgres** for
listings and **R2** for media and tiles. This page is the deploy guide and launch
checklist; incident, cost and rollback procedures are in
[RUNBOOK.md](./RUNBOOK.md), and Cloudflare/R2 configuration is in
[CLOUDFLARE.md](./CLOUDFLARE.md).

> **Two phases.** The first testing deployment runs on
> `https://yowrealty.vercel.app` with Resend's sandbox sender and temporary
> `r2.dev` media and tile URLs; indexing stays off. The tile archive is a
> versioned object in `yow-public` (`tiles/da-nang-YYYYMMDD.pmtiles`) with a
> bucket CORS rule that allows ranged reads. The custom-domain, Cloudflare,
> verified-Resend and `cdn.`/`tiles.` steps below are the later cutover after the
> domain is chosen.

## CI

`.github/workflows/ci.yml` runs on pull requests and pushes to `main`:

- `quality`: audit, lint, typecheck, unit tests, build, secret scan. The build
  starts the compose Postgres and seeds it first, because listing pages and the
  sitemap are prerendered from the database.
- `e2e`: Playwright resets the disposable `yowrealty_e2e` database, starts its
  dedicated Neon proxy, migrates and seeds it, builds and serves the production
  app, then runs smoke + axe checks. The developer database is untouched.

Protect `main` and require both jobs. CI does not deploy: production releases
are manual, as described in [Deploying](#deploying).

## Vercel project

- Import the repo, framework preset Next.js, root = repo root, Node 22.
- Function region: **Singapore (`sin1`)** — the closest region to Da Nang.
- Create the Neon project in the same region so `/buy`, `/rent` and
  `/homes/*` queries do not cross an ocean.
- Hobby has no Spend Management and no overage billing, but it can pause the
  project at its limits. Cost safety comes from Cloudflare caching, bounded
  queries and R2's zero egress.
- **Upgrade trigger:** first paid marketing, sustained traffic, or any need for
  Vercel Firewall / Spend Management. Upgrade to Pro when that happens.

## Environment variables

| Variable                         | Preview                           | Production                                       |
| -------------------------------- | --------------------------------- | ------------------------------------------------ |
| `NEXT_PUBLIC_SITE_URL`           | preview URL                       | `https://<domain>`                               |
| `NEXT_PUBLIC_VND_PER_USD`        | 26000                             | current rate                                     |
| `NEXT_PUBLIC_PMTILES_URL`        | R2 versioned `.pmtiles` (phase 1) | `https://tiles.<domain>/vietnam-YYYY-MM.pmtiles` |
| `NEXT_PUBLIC_MEDIA_BASE_URL`     | preview R2 CDN                    | `https://cdn.<domain>`                           |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | test/preview key                  | prod key                                         |
| `TURNSTILE_SECRET_KEY`           | test secret                       | prod secret                                      |
| `RESEND_API_KEY`                 | dev key                           | prod key                                         |
| `CONTACT_TO_EMAIL`               | your inbox                        | business inbox                                   |
| `CONTACT_FROM_EMAIL`             | onboarding@resend.dev             | `info@<domain>`                                  |
| `DATABASE_URL`                   | Neon branch (pooled)              | Neon prod (pooled)                               |
| `DIRECT_URL`                     | Neon branch (direct)              | Neon prod (direct, migrations only)              |
| `ADMIN_PASSWORD_HASH`            | preview password hash             | production password hash                         |
| `ADMIN_SESSION_SECRET`           | preview secret                    | production secret                                |
| `NEXT_PUBLIC_ALLOW_INDEXING`     | `false`                           | `true` only after content + legal sign-off       |

`DATABASE_URL` must be available at **build time**, not just runtime: the build
prerenders listing pages and the sitemap from Postgres. A preview branch needs
migrations and the seed applied before its first preview build.

Never commit `.env`; never expose secrets in `NEXT_PUBLIC_*`. The committed
`.vercelignore` also keeps every local `.env*` file out of CLI deployments:
Vercel project variables must be the only source of build/runtime config.
`NEON_LOCAL_PROXY_URL` is Docker-Compose-only and must not exist in Vercel, and
`DATABASE_URL` there must be the pooled Neon connection string.

## First deploy

Migrations first. Then load the real listing data from a data-only export of the
staging/local database (the fixture seed is not launch data). Do **not** run
`npm run db:seed` against production: it upserts the fixture set, resets
versions/status and replaces images for those slugs.

```bash
# Once per environment, with DATABASE_URL/DIRECT_URL pointed at that database:
npm run db:migrate

# Restore/import the real listing data (data-only dump) here.
```

A data-only export from the cleaned local database is enough. Keep it to the
public application tables and exclude the materialized view, audit log and
stale media jobs:

```bash
docker compose exec -T postgres pg_dump -U yow -d yowrealty \
  --data-only --schema=public --no-owner --no-privileges \
  --exclude-table=public.listing_summary \
  --exclude-table=public.listing_audit_log \
  --exclude-table=public.media_jobs \
  > .data/yowrealty-data.sql

# Production target (unpooled connection):
psql "$DIRECT_URL" -v ON_ERROR_STOP=1 -f .data/yowrealty-data.sql

# pg_dump does not restore materialized-view contents:
psql "$DIRECT_URL" -c "refresh materialized view listing_summary;"
```

Do this into a migrated, empty database. If you ran `npm run db:seed` first,
the fixture rows are already there; truncate/recreate instead of importing on
top of them. Never run `db:seed` against production after staff edits.

### Blog content

Blog posts are a single table (`public.blog_posts`); there is no blog media
table. Covers are stored as R2 object keys and inline images are absolute URLs
under `NEXT_PUBLIC_MEDIA_BASE_URL`. Local and production read the same R2
bucket, so moving the rows is enough for the images to resolve.

Production was still missing migrations 0018-0020 when this was written, so
apply migrations first. The helper refuses to import until `blog_posts` and the
`news`/`projects` category check exist.

```bash
# Apply pending migrations to the production DIRECT_URL.
CONFIRM=yes bash scripts/copy-blog-data.sh migrate "$DIRECT_URL"

# Dump local blog_posts and merge it into production (keeps prod-only rows).
CONFIRM=yes bash scripts/copy-blog-data.sh apply "$DIRECT_URL"

# Or make production an exact mirror of local (truncates blog_posts).
CONFIRM=yes bash scripts/copy-blog-data.sh apply "$DIRECT_URL" --replace

# Check row counts and, optionally, that every referenced R2 object exists.
bash scripts/copy-blog-data.sh verify "$DIRECT_URL" --check-r2
```

`apply` backs up the target first and runs in a single transaction. It replaces
target rows with the same id or slug and keeps rows that exist only in
production. `--replace` is the destructive exact-copy mode. Dumps and backups
land in `.data/` (git-ignored). Set `ALLOW_NON_NEON=yes` and `SKIP_BACKUP=yes`
only for a local rehearsal.

Then deploy manually with `vercel deploy --prod`; pushing to `main` does not
deploy. Pull requests still get preview URLs that are `noindex`. See
[Deploying](#deploying).

## Deploying

Automatic Git deployments to `main` are disabled in
[`vercel.json`](../vercel.json):

```json
{
  "git": {
    "deploymentEnabled": {
      "main": false
    }
  }
}
```

Pull requests still get preview deployments. Production is deployed manually
after CI passes:

```bash
# Once per checkout
vercel link

# Deploy the current checkout; use a clean main checkout with green CI
git switch main && git pull
vercel deploy --prod
```

`vercel deploy --prod` uploads the working tree and builds on Vercel, so the
production environment variables (including `DATABASE_URL`) are available at
build time. Wait for the command to print the production URL, then run the
[verification checks](#verification).

To build locally and upload the prebuilt output instead:

```bash
vercel pull --yes --environment=production
vercel build --prod
vercel deploy --prebuilt --prod
```

The local build needs `DATABASE_URL` and network access to Neon. Prefer the
remote-build command unless you need to inspect the artifact.

Environment-variable changes only take effect after a new deployment. To
automate production deploys in CI instead, add a GitHub Actions job that runs
after `quality` and `e2e`, authenticates with a `VERCEL_TOKEN` secret, and runs
the commands above. That is not configured in this repository.

## Cloudflare and third parties

- Apex `A`/CNAME-flattened to Vercel with the orange cloud on; `www` → apex;
  `cdn` → R2 public bucket; `tiles` → R2 tile bucket.
- SSL/TLS **Full (strict)**. Do not enable Rocket Loader, Auto Minify or Email
  Obfuscation. Confirm HSTS and security headers survive the proxy.
- Add apex, `www` and `*.vercel.app` preview hosts to Turnstile. Before the
  custom domain is ready, `yowrealty.vercel.app` (and the preview wildcard) is
  enough; add the final apex/`www` to the same widget later.
- Verify the Resend sending domain (SPF/DKIM/DMARC) and switch
  `CONTACT_FROM_EMAIL` to the business address.

Details: [CLOUDFLARE.md](./CLOUDFLARE.md).

## Verification

```bash
curl -I https://<domain>/                         # 307 → /en, HSTS present
curl -sI https://<domain>/buy | grep -i cf-cache-status
curl -sI https://<domain>/buy?beds=2 | grep -i cf-cache-status
curl -sI https://cdn.<domain>/listings/example-1600.avif
curl -sI -H "Range: bytes=0-1" https://tiles.<domain>/vietnam-YYYY-MM.pmtiles  # 206
curl -sI https://<domain>/admin | grep -iE 'cache-control|location|x-robots-tag'
curl -s https://<domain>/robots.txt
```

Also run the bundled check:

```bash
BASE_URL=https://<domain> \
CDN_ASSET_URL=https://cdn.<domain>/listings/example-1600.avif \
TILES_URL=https://tiles.<domain>/vietnam-YYYY-MM.pmtiles \
npm run verify:production
```

Before deploying, wait for CI to pass for the commit you are deploying. CI runs
the production build and secret scan; `vercel deploy --prod` repeats the build on
Vercel.

## Launch checklist

- **Plan.** Hobby accepted with the upgrade trigger above; `*.vercel.app`
  bypass understood.
- **Edge.** Cloudflare proxy active on the apex with Full (strict); cache rules
  verified (`HIT` on `/buy`).
- **Media.** Production images on `cdn.<domain>` with immutable caching; no
  `/_next/image` traffic; R2 billing alerts set.
- **Tiles.** Archive on `tiles.<domain>`, CORS + `Range` → `206`, attribution
  visible, refresh scheduled.
- **Security.** Header/CSP checks pass, contact rate limiting works, `/admin` is
  uncached and `noindex`.
- **Database.** Neon production database created, migrations applied, real
  listing data imported (not the fixture seed), PITR/branching enabled.
- **Dashboard.** Admin password hash and session secret set; a draft can be
  created, previewed, published and archived.
- **Content.** Staff have entered and reviewed real listings with licensed
  photography and approved stats; no placeholder copy.
- **Legal.** Privacy and Terms are drafted; have a Vietnamese lawyer review them
  before a real commercial launch, and add a real business registration/licence
  if one applies.
- **Contact.** Resend domain verified, inbox monitored, fallback phone correct.
- **Indexing.** `NEXT_PUBLIC_ALLOW_INDEXING=true` only after content and legal
  sign-off.
- **Brand.** Final logo, colors and fonts in place with Vietnamese glyph
  coverage.

## Rollback

- Promote the previous Vercel deployment — it takes under a minute.
- Keep the previous tile archive URL reachable; never overwrite an immutably
  cached file.
- Database rollback uses Neon PITR/branches. See
  [RUNBOOK.md](./RUNBOOK.md#8-rollback).
