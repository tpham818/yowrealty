# YOW Realty

Bilingual (Vietnamese-first, English optional) real estate site for Da Nang,
Vietnam. Zillow-inspired search and listing experience backed by Postgres, with
fixtures retained as test data and a rollback path.

## Stack

- [Next.js 16](https://nextjs.org) (App Router, `src/`, Turbopack, Cache
  Components)
- React 19 + TypeScript (strict)
- Tailwind CSS v4 (CSS-first config in `src/app/globals.css`)
- [shadcn/ui](https://ui.shadcn.com) (new-york style, Radix primitives, neutral)
- [next-intl](https://next-intl.dev) v4 (`/vi` default, `/en`, URL-prefixed)
- Neon Postgres + Drizzle ORM (`@neondatabase/serverless`, `drizzle-kit`)
- Vitest + Testing Library (jsdom) + PGlite for SQL integration tests

## Prerequisites

- Node.js 22.12 or newer (`.nvmrc` pins major 22)
- npm 10+

## Getting started

```bash
nvm use
npm ci
cp .env.example .env.local   # fill in as features land
npm run dev
```

Open <http://localhost:3000>. `/` redirects to `/vi`; English lives under
`/en`. UI copy is in `src/messages/{vi,en}.json`, and prices/areas are formatted
per locale from canonical VND/m² values.

## Commands

| Command                     | Purpose                                     |
| --------------------------- | ------------------------------------------- |
| `npm run dev`               | Start the Turbopack dev server              |
| `npm run build`             | Production build                            |
| `npm start`                 | Serve the production build                  |
| `npm run lint`              | ESLint (`eslint .`)                         |
| `npm run typecheck`         | TypeScript, no emit                         |
| `npm test`                  | Vitest, single run                          |
| `npm run test:watch`        | Vitest, watch mode                          |
| `npm run test:e2e`          | Build, start and run Playwright smoke + axe |
| `npm run test:e2e:install`  | Install the Chromium browser                |
| `npm run format`            | Prettier + Tailwind class sorting           |
| `npm run db:generate`       | Generate a Drizzle migration                |
| `npm run db:migrate`        | Apply migrations (`DIRECT_URL`)             |
| `npm run db:seed`           | Upsert fixture data (idempotent)            |
| `npm run db:seed:reset`     | Delete + reseed (local only)                |
| `npm run db:studio`         | Open Drizzle Studio                         |
| `npm run media:build`       | Generate R2 derivatives + manifest          |
| `npm run secrets:check`     | Scan build output for secret values         |
| `npm run verify:production` | Post-deploy cache/header/tile checks        |

## Environment

Every variable lives in [`.env.example`](./.env.example) with notes. `.env*`
files are git-ignored; commit only `.env.example`. Without `DATABASE_URL` the
app reads fixtures, so tests and a no-env local build still work.

## Database (Neon + Drizzle)

Listings live in Neon Postgres through the Vercel Marketplace. The public site,
home featured row and listing detail pages all read the same tables the staff
dashboard writes. `src/lib/listings/repository.ts` keeps the async signatures;
`LISTINGS_DATA_SOURCE=fixtures` selects the fixture rollback path.

```bash
# Once per environment, with DIRECT_URL set to the unpooled connection string:
npm run db:migrate
npm run db:seed          # safe to re-run; upserts by slug/natural key
npm run db:seed:reset    # local development only
```

- **Connections:** runtime reads use the pooled `DATABASE_URL` through Neon's
  HTTP driver. Migrations and the seed use `DIRECT_URL` over TCP (`pg`); the
  seed needs the dependent writes and transactions the HTTP driver cannot do.
- **Migrations:** commit everything under [`drizzle/`](./drizzle). Run
  `npm run db:migrate` in CI or as a deliberate deploy step, never per request.
  `0000_init_listings.sql` enables `unaccent` + `pg_trgm`, adds the search
  trigger and creates the `listing_summary` materialized view (refreshed after
  writes). `0003`/`0004` consolidate the bilingual address columns into
  `street`/`ward` and district names into a single Vietnamese `name`.
- **Preview branches:** connect the Neon integration in Vercel so every preview
  deployment gets its own database branch. A preview must never write
  production; `db:seed --reset` is refused when `NODE_ENV` or `VERCEL_ENV` is
  `production`.
- **Address:** street and ward are single Vietnamese values, not translated on
  the English site. Districts and their wards are static lists in
  `src/lib/data/districts.ts`; the dashboard picks both from dropdowns and the
  server rejects a ward that does not belong to the selected district.
- **Search:** `search_text` is a normalized, diacritic-free document written by
  the seed/dashboard (`buildListingSearchText`); a trigger turns it into
  `search_vector`. Filters, sorting and keyset pagination run in SQL, and every
  public query filters `status = 'published'`.
- **Caching:** per-filter results are cached for 60s (`cacheLife` in
  `src/lib/listings/queries.ts`) and tagged `listings`. Every dashboard write
  calls `revalidateListings({ slug })` in `src/lib/listings/revalidate.ts`; it
  refreshes the summary view, expires the tags/routes and purges Cloudflare when
  `CLOUDFLARE_ZONE_ID`/`CLOUDFLARE_API_TOKEN` are set.
- **Media:** rows store R2 object keys, never absolute CDN URLs. Public URLs are
  derived from `NEXT_PUBLIC_MEDIA_BASE_URL` at read time; only the temporary
  Unsplash `external_url` used by mock data is absolute. `RemoteImage` uses the
  custom loader in `src/lib/media/image-loader.ts`, so it requests
  pre-generated R2 derivatives and **never** `/_next/image`; fixture Unsplash
  URLs get their width rewritten without touching Vercel's optimizer.

SQL integration tests run the real migrations and seed against in-process
PGlite, so `npm test` needs no database server.

### Local Docker stack

[`docker-compose.yml`](./docker-compose.yml) runs the app, Postgres 17, and a
local Neon HTTP proxy. The proxy is required because the runtime uses
`drizzle-orm/neon-http`; plain Postgres does not speak Neon's HTTP protocol.

```bash
docker compose up -d --build
docker compose exec app npm run db:seed   # once, or after fixture changes
```

- **App:** <http://localhost:3000>
- **Database GUI:** host `127.0.0.1`, port `5433`, database `yowrealty`, user
  `yow`, password `yow`, SSL off. Connection string:
  `postgresql://yow:yow@127.0.0.1:5433/yowrealty`. Connect directly to Postgres,
  not to the `neon-proxy` port.
- **Compose overrides:** the app container uses service names (`postgres`,
  `neon-proxy`) instead of the host-oriented values in `.env.local`, and the
  `migrate` service applies pending migrations before the app starts.
- **Schema changes:** run `npm run db:generate`, then
  `docker compose up -d --build`.
- **Data:** `docker compose down` keeps the database; `docker compose down -v`
  deletes the Postgres, `node_modules`, and `.next` volumes. Rebuild after
  dependency changes, and remove `yowrealty_yow_node_modules` if the cached
  volume is stale.

### Fixture photos in R2

The seed stores 30 unique Unsplash URLs across the fixture listings. To move
them into R2, set the `R2_*` values and `NEXT_PUBLIC_MEDIA_BASE_URL` in
`.env.local`, then run:

```bash
npm run media:import-fixtures              # download, process, upload, repoint DB
npm run media:import-fixtures -- --dry-run # download + process only
npm run media:import-fixtures -- --limit=1 # test one image
```

The importer downloads each source at 2400px, generates the same derivative set
as the admin uploader (400/800/1200/1600 in AVIF + WebP), compresses the stored
source once with mozjpeg (WebP when alpha is present), uploads both, and updates
`listing_images.storage_key` so the app stops using the Unsplash URL. Re-run it
after `npm run db:seed`, which resets those rows to the temporary URLs.

```text
yow-originals-local/
  originals/fixtures/<content-hash>.jpg

yow-public-local/
  listings/<content-hash>-400.avif
  listings/<content-hash>-400.webp
  listings/<content-hash>-800.avif
  listings/<content-hash>-800.webp
  listings/<content-hash>-1200.avif
  listings/<content-hash>-1200.webp
  listings/<content-hash>-1600.avif
  listings/<content-hash>-1600.webp
```

Public keys are content-addressed; the listing slug is never part of the key
because slugs can be edited. Postgres stores the `-1200.avif` key and is the
source of truth linking a listing row to its objects. The custom loader derives
the sibling widths and formats. Admin uploads start at
`originals/<listingId>/<uuid>.<ext>` and are replaced by a compressed
`originals/<listingId>/<content-hash>.<ext>` source after processing.
After importing, restart the app so the Next cache picks up the new DB values:

```bash
docker compose restart app
```

## Staff dashboard (`/admin`)

`/admin` is an internal, shared-password dashboard for creating and editing
listings without a deploy. It is not locale-prefixed and has no public
navigation, sitemap entry or indexable preview; every admin response is
`no-store` + `noindex`.

```bash
# One shared password lives in server env as a bcrypt hash.
npm run admin:hash -- "<long shared password>"   # ADMIN_PASSWORD_HASH
npm run admin:secret                              # ADMIN_SESSION_SECRET
```

- **Env-file escaping:** Next expands `$NAME` in `.env` files, so escape every
  `$` in the bcrypt hash when writing it to `.env.local`:
  `npm run --silent admin:hash -- "<password>" | sed 's/\$/\\$/g'`. Vercel env
  values are stored literally and do not need escaping.
- **Auth:** one shared password (bcrypt hash, server-only), Turnstile on the
  login form, and a per-IP + global rate limit (5 failures / 15 min, then
  lockout). A successful login sets a signed stateless cookie
  (`__Host-yow_admin`, 8 hours, `HttpOnly`, `Secure`, `SameSite=Lax`).
  Rotating `ADMIN_SESSION_SECRET` logs everyone out; changing
  `ADMIN_PASSWORD_HASH` invalidates the old password. `proxy.ts` redirects
  unauthenticated browsers, and every page/Server Action/route handler calls
  `requireAdmin()`/`isAdminSessionValid()` again — middleware is not
  authorization.
- **CSRF:** `SameSite=Lax` plus an explicit `Origin` check on every mutation
  (`src/lib/admin/origin.ts`).
- **Editor:** one form with a single action bar at the bottom — fields, floor
  plans and photo metadata stay local until **Save as draft**, **Save changes**
  or **Publish**. Publishing saves the current form first, then validates it.
  Drafts are invisible publicly; unpublish returns to draft and archive hides
  the listing. Every write bumps `version`; a stale form returns a conflict
  instead of overwriting. Writes are recorded in the append-only
  `listing_audit_log` (action + changed fields, no actor) and call
  `revalidateListings()`.
- **Language:** the admin UI toggles VI/EN through the `yow_admin_locale`
  cookie (default VI). Listing content stays bilingual; there is no
  `/admin/vi` URL.
- **Photos:** staff choose a JPEG/PNG/WebP file (max 15 MB). With `R2_*`
  configured, the browser gets a short-lived presigned PUT into the private
  `yow-originals` bucket; otherwise local development writes originals to
  `.data/media` and derivatives to `public/uploads` (both git-ignored). Then
  `POST /api/admin/media/process` validates the bytes by magic number, writes
  AVIF/WebP derivatives and a 24px LQIP with `sharp`, and replaces the raw
  upload with a compressed 2400px source (mozjpeg q82, or WebP when alpha)
  when that is smaller. The derivatives are generated from the raw bytes first,
  so the visible images keep their quality. It then inserts a **pending** image
  row. Pending rows are excluded from public reads until the bottom Save
  commits them; failed jobs stay visible and retryable. See
  [`docs/CLOUDFLARE.md`](./docs/CLOUDFLARE.md) for bucket CORS and token scopes.
- **Not in scope:** per-user accounts, roles, password reset, individual audit
  attribution, and Cloudflare Access (see the ticket for the accepted risk).

## Map tiles and assets

The results map uses MapLibre with a self-hosted Protomaps PMTiles archive. No
vendor key is required, and local development works with **no environment
variables**: the app falls back to `/tiles/da-nang.pmtiles`.

```bash
# BUILD_DATE comes from https://maps.protomaps.com/builds/
BUILD_DATE=20261125 bash scripts/fetch-tiles.sh
npm run dev   # /vi/buy or /en/rent
```

The development archive is git-ignored. Production extracts Vietnam (or
central Vietnam) at z0–15, uploads it to a public-read Cloudflare R2 bucket with
CORS and `Range` support, and sets `NEXT_PUBLIC_PMTILES_URL` to the versioned
file URL. Verify `curl -I -H "Range: bytes=0-1" <url>` returns `206 Partial
Content`; a server that ignores `Range` makes PMTiles unusable. Refresh by
extracting a new file under a new dated name, updating the env var, and
redeploying (never overwrite an immutably cached archive).

Glyphs and the light sprite are committed under `public/map-assets/` and served
by the app; `scripts/fetch-map-assets.sh` restores missing files. Fonts are
OFL-licensed (see `public/map-assets/fonts/OFL.txt`), and OpenStreetMap
attribution stays visible in the map control and the fallback panel.

MapLibre's worker is served from `public/maplibre/maplibre-gl-worker.mjs`
because Turbopack cannot resolve the package's built-in worker URL under
`next dev`. Run `bash scripts/sync-maplibre-worker.sh` after upgrading
`maplibre-gl`.

## Security, caching & media CDN

`next.config.ts` sends HSTS (production), CSP, `nosniff`, `Referrer-Policy`,
`Permissions-Policy`, `X-Frame-Options` and `poweredByHeader: false`. Previews
get `X-Robots-Tag: noindex`; `/admin/*` is always `no-store` and `noindex`.
The CSP is source-restricted rather than nonce-based so HTML stays cacheable.
`src/lib/cache/edge.ts` emits `Cloudflare-CDN-Cache-Control`: normalized
`/buy` and `/rent` filter tuples are cacheable for 60s, while `q`, `keywords`,
`cursor` and `trail` bypass the edge cache. The proxy also 308-redirects
non-canonical results URLs (unknown parameters, invalid values, unstable order)
to a no-store URL, so arbitrary query strings cannot become cache keys.

Media derivatives are generated offline and served from R2:

```bash
MEDIA_ORIGINALS_DIR=media/originals npm run media:build
```

This writes content-hashed 400/800/1200/1600 px AVIF + WebP files under
`media/derived/`, strips EXIF, normalizes orientation, and refreshes
`src/lib/media/manifest.json` with srcsets and LQIPs. Upload each object with
`Cache-Control: public, max-age=31536000, immutable`; see
[`docs/CLOUDFLARE.md`](./docs/CLOUDFLARE.md) for the buckets, DNS, cache rules,
rate limits, CORS and verification commands. Incident and cost procedures live
in [`docs/RUNBOOK.md`](./docs/RUNBOOK.md).

Before launch, run `npm run build`, `npm run secrets:check`, and the production
verification script:

```bash
BASE_URL=https://<domain> \
CDN_ASSET_URL=https://cdn.<domain>/listings/example-1600.avif \
TILES_URL=https://tiles.<domain>/vietnam-YYYY-MM.pmtiles \
npm run verify:production
```

## Project layout

```
src/
  app/[locale]/   # localized public routes; root layout sets <html lang>
  app/admin/      # shared-password dashboard (own root layout, no locale prefix)
  app/api/admin/  # one Node route per photo processing job
  components/
    ui/           # shadcn components we own
    admin/        # dashboard forms, tables and photo manager
    layout/ home/ listings/ filters/ map/ contact/
  i18n/           # routing, request config, navigation, locale guard
  lib/
    admin/        # auth, session, validation, audit, admin repository
    cache/        # edge cache policy (Cloudflare headers)
    data/         # fixtures (test data + rollback), taxonomy, media pool
    db/           # Drizzle schema, Neon client, seed, maintenance
    media/        # R2 derivative keys, loader, upload pipeline, manifest
    security/     # CSP + static security header rules
    filters/ format/ i18n/ listings/ seo/
  messages/       # vi.json, en.json (public site)
  types/
  proxy.ts        # locale middleware, admin guard + edge cache headers
drizzle/          # committed SQL migrations + snapshots
scripts/          # seed, media build, secret scan, verification helpers
docs/             # tickets, Cloudflare setup, runbook
public/brand/
```

## Tickets

Work is tracked in [`docs/tickets/`](./docs/tickets). Start with
[`YOW-0000-overview.md`](./docs/tickets/YOW-0000-overview.md); YOW-0001
(foundation) is complete.

Each ticket must pass the quality gate before the next begins: `npm run lint`,
`npm run typecheck`, `npm test`, `npm run build`, both locales at 375/768/1280,
and no hydration warnings.

## Notes

- Light theme only; no dark mode or theme provider.
- No component library beyond shadcn/Radix.
- Next.js 16 specifics: `params`/`searchParams` are Promises, `next lint` is
  gone, routing middleware lives in `proxy.ts`, Turbopack is the default.
