# Deployment

Target setup: **Vercel Hobby** behind **Cloudflare**, with **Neon Postgres** for
listings and **R2** for media and tiles. This page is the deploy guide and launch
checklist; incident, cost and rollback procedures are in
[RUNBOOK.md](./RUNBOOK.md), and Cloudflare/R2 configuration is in
[CLOUDFLARE.md](./CLOUDFLARE.md).

## CI

`.github/workflows/ci.yml` runs on pull requests and pushes to `main`:

- `quality`: audit, lint, typecheck, unit tests, build, secret scan. The build
  starts the compose Postgres and seeds it first, because listing pages and the
  sitemap are prerendered from the database.
- `e2e`: Playwright starts the compose database, migrates and seeds it, builds
  and serves the production app, then runs smoke + axe checks.

Protect `main` and require both jobs.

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

| Variable                         | Preview                  | Production                                       |
| -------------------------------- | ------------------------ | ------------------------------------------------ |
| `NEXT_PUBLIC_SITE_URL`           | preview URL              | `https://<domain>`                               |
| `NEXT_PUBLIC_VND_PER_USD`        | 26000                    | current rate                                     |
| `NEXT_PUBLIC_PMTILES_URL`        | local extract `/tiles/…` | `https://tiles.<domain>/vietnam-YYYY-MM.pmtiles` |
| `NEXT_PUBLIC_MEDIA_BASE_URL`     | Unsplash or preview CDN  | `https://cdn.<domain>`                           |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | test/preview key         | prod key                                         |
| `TURNSTILE_SECRET_KEY`           | test secret              | prod secret                                      |
| `RESEND_API_KEY`                 | dev key                  | prod key                                         |
| `CONTACT_TO_EMAIL`               | your inbox               | business inbox                                   |
| `CONTACT_FROM_EMAIL`             | onboarding@resend.dev    | `hello@<domain>`                                 |
| `DATABASE_URL`                   | Neon branch (pooled)     | Neon prod (pooled)                               |
| `DIRECT_URL`                     | Neon branch (direct)     | Neon prod (direct, migrations only)              |
| `ADMIN_PASSWORD_HASH`            | preview password hash    | production password hash                         |
| `ADMIN_SESSION_SECRET`           | preview secret           | production secret                                |
| `NEXT_PUBLIC_ALLOW_INDEXING`     | `false`                  | `true` only after content + legal sign-off       |

`DATABASE_URL` must be available at **build time**, not just runtime: the build
prerenders listing pages and the sitemap from Postgres. A preview branch needs
migrations and the seed applied before its first preview build.

Never commit `.env`; never expose secrets in `NEXT_PUBLIC_*`.

## First deploy

```bash
# Once per environment, with DATABASE_URL/DIRECT_URL pointed at that database:
npm run db:migrate
npm run db:seed          # idempotent; upserts by slug/natural key
```

Then deploy. Pushing to `main` deploys production; pull requests get preview
URLs that are `noindex`.

## Cloudflare and third parties

- Apex `A`/CNAME-flattened to Vercel with the orange cloud on; `www` → apex;
  `cdn` → R2 public bucket; `tiles` → R2 tile bucket.
- SSL/TLS **Full (strict)**. Do not enable Rocket Loader, Auto Minify or Email
  Obfuscation. Confirm HSTS and security headers survive the proxy.
- Add apex, `www` and `*.vercel.app` preview hosts to Turnstile.
- Verify the Resend sending domain (SPF/DKIM/DMARC) and switch
  `CONTACT_FROM_EMAIL` to the business address.

Details: [CLOUDFLARE.md](./CLOUDFLARE.md).

## Verification

```bash
curl -I https://<domain>/                         # 307 → /vi, HSTS present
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

Before promoting a build, run `npm run build` and `npm run secrets:check`
locally or in CI.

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
- **Database.** Neon production database created, migrations applied, seed/parity
  suite passed, no fixtures on the runtime path, PITR/branching enabled.
- **Dashboard.** Admin password hash and session secret set; a draft can be
  created, previewed, published and archived.
- **Content.** Staff have entered and reviewed real listings with licensed
  photography, verified stats and no placeholder copy.
- **Legal.** Privacy, Terms and brokerage license/registration reviewed for
  Vietnam.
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
