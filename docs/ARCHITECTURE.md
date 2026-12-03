# Architecture

How the site is put together. For product/domain rules see
[DOMAIN.md](./DOMAIN.md); for deploy and operations see
[DEPLOYMENT.md](./DEPLOYMENT.md) and [RUNBOOK.md](./RUNBOOK.md).

## Stack and rendering

- **Next.js 16 App Router** (`src/`), React 19, TypeScript strict, Turbopack,
  Cache Components / partial prerendering.
- **Tailwind CSS v4** with CSS-first config in `src/app/globals.css`, plus
  shadcn/ui (new-york) on Radix primitives.
- **next-intl v4**: `/vi` is the default and `/en` is the optional locale.
  Public routes live under `src/app/[locale]/`; `/admin` has its own root layout
  with no locale prefix.
- **`src/proxy.ts`** runs the locale middleware, guards unauthenticated admin
  requests, and emits edge-cache headers. It is routing/middleware, not
  authorization — every admin page, Server Action and route handler re-checks
  the session.

Public routes are prerendered where possible. Listing detail and unit pages
render on demand and block on their queries (`instant = false`), while the
sitemap reads published slugs, so **`next build` queries Postgres**. A missing
or unreachable `DATABASE_URL` fails the build instead of silently serving
placeholder data, and a database with no published listings still builds.

## Data access

```
pages / components
        │
        ▼
src/lib/listings/repository.ts   ← the only public listing API
        │
        ▼
src/lib/listings/db-repository.ts  ← SQL, hydration, pagination
        │
        ▼
Neon Postgres (drizzle-orm/neon-http)
```

- `repository.ts` is Postgres-only. It keeps async signatures so pages do not
  depend on the query layer, and caches one `createDbListingRepository(getDb())`
  instance per process.
- `db-repository.ts` builds the SQL for filters, sorting, keyset pagination,
  similar listings, sitemap slugs and unit paths. It hydrates rows (images,
  units, localized text) into the domain `Listing` shape.
- `src/lib/admin/repository.ts` is the dashboard's write-side entry point. It is
  database-only and exposes `isAdminDatabaseReady()` so pages can render a
  configuration notice instead of throwing when `DATABASE_URL` is absent.
- The arrays under `src/lib/data/` are **seed input and parity-test
  expectations**, never a runtime source. `scripts/seed.ts` converts them into
  rows; the PGlite suite compares the SQL results against them.
- Runtime reads use the pooled `DATABASE_URL` through Neon's HTTP driver.
  Migrations and the seed use the unpooled `DIRECT_URL` over TCP (`pg`), because
  DDL, dependent writes and transactions are not supported over HTTP.

### Local database proxy

The app always talks to Neon's HTTP protocol, including locally. Plain Postgres
does not speak it, so [`docker-compose.yml`](../docker-compose.yml) runs
Postgres 17 behind the local Neon HTTP proxy (`NEON_LOCAL_PROXY_URL`). See the
README for the setup commands and the database GUI connection details.

## Schema and migrations

Migrations are committed under [`drizzle/`](../drizzle) and applied with
`npm run db:migrate` (never per request). The schema lives in
`src/lib/db/schema.ts`.

- `0000_init_listings.sql` enables `unaccent` + `pg_trgm`, creates the
  `search_vector` trigger and the `listing_summary` materialized view.
- `0003`/`0004` consolidated bilingual address columns into `street`/`ward` and
  district names into a single Vietnamese `name`.
- `listing_summary` holds min/max price, area, beds and baths per listing, plus
  `unitsAvailable`. Every write path refreshes it; filters and sorting read it
  instead of recomputing from units.
- `listing_audit_log` is append-only: action plus changed fields, no actor.

## Search and filtering

- The results URL is the only filter state. `src/lib/filters/schema.ts` parses it
  with Zod, ignoring unknown or invalid values individually.
- `src/lib/listings/search-text.ts` builds a normalized, diacritic-free
  `search_text` document from both locales: title, description, street, ward,
  district, kind, property type, amenities and views. A trigger turns it into
  `search_vector`.
- Filters, sorting and keyset pagination run in SQL. `q` searches both locales
  and tolerates missing Vietnamese diacritics.
- Every public query adds `status = 'published'`. Drafts and archived rows are
  invisible on listing pages, results, the featured row, similar listings and
  the sitemap.
- `sort=recommended` orders featured first, then newest; the other sorts are
  `newest`, `price-asc` and `price-desc`.

Filter semantics are documented in [DOMAIN.md](./DOMAIN.md#filter-semantics).

## Caching and revalidation

- Per-filter results are cached for 60 seconds (`cacheLife` in
  `src/lib/listings/queries.ts`) and tagged `listings`.
- Every dashboard write calls `revalidateListings({ slug })` in
  `src/lib/listings/revalidate.ts`. It refreshes `listing_summary`, expires the
  `listings` tag and affected routes, and purges Cloudflare when
  `CLOUDFLARE_ZONE_ID` / `CLOUDFLARE_API_TOKEN` are configured.
- `src/lib/cache/edge.ts` emits `Cloudflare-CDN-Cache-Control`. Normalized
  `/buy` and `/rent` filter tuples are cacheable for 60s; `q`, `keywords`,
  `cursor` and `trail` bypass the edge cache.
- The proxy 308-redirects non-canonical results URLs (unknown parameters,
  invalid values, unstable order) to a no-store URL, so arbitrary query strings
  cannot become cache keys.
- "Mới" badges read the current date from `getListingsNow()` in
  `src/lib/listings/queries.ts`. It is a `'use cache'` function with a one-hour
  lifetime, because Cache Components rejects an uncached clock read during
  prerender.
- Cache rules, purge policy and rate limits are documented in
  [CLOUDFLARE.md](./CLOUDFLARE.md).

## Security headers

`next.config.ts` emits HSTS (production), CSP, `nosniff`, `Referrer-Policy`,
`Permissions-Policy`, `X-Frame-Options`, and disables `X-Powered-By`. The CSP is
source-restricted rather than nonce-based so HTML stays cacheable. Preview
deployments get `X-Robots-Tag: noindex`, while `/admin/*` is always `no-store`
and `noindex`.

Static header rules live in `src/lib/security/headers.ts`; keep them covered by
tests when routes or third-party origins change.

## Media

Listings store R2 object keys, never absolute CDN URLs. Public URLs are derived
from `NEXT_PUBLIC_MEDIA_BASE_URL` at read time, and the custom image loader
serves pre-generated derivatives instead of `/_next/image`. The full pipeline —
bucket layout, derivatives, admin uploads, fixture import — is in
[MEDIA.md](./MEDIA.md).

## Maps

The results map uses MapLibre with a self-hosted Protomaps PMTiles archive and
no vendor key. Tiles, glyphs, the sprite and the worker are covered in
[MAP.md](./MAP.md).

## Staff dashboard

`/admin` is a shared-password dashboard with its own layout, auth, audit log and
photo pipeline. See [ADMIN.md](./ADMIN.md).

## Tests

- **Unit/component:** Vitest + Testing Library in jsdom
  (`src/**/*.{test,spec}.{ts,tsx}`).
- **SQL integration:** Vitest in Node with **PGlite**, an in-process Postgres
  that runs the real migrations and seed. `npm test` therefore needs no database
  server or `DATABASE_URL`.
- **End-to-end:** Playwright starts the compose Postgres, migrates and seeds it,
  builds the production app and runs axe/smoke checks. See the README.
