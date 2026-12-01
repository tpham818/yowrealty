# YOW-0013 — Listings database, seed & server-side search

**Status:** In review — 2026-12-01 (schema, seed, server-side search/pagination
and PGlite parity tests complete; Neon branch/CI migration and p95 sign-off
happen at deploy).
**Depends on:** YOW-0012 (contact), YOW-0004 (repository)
**Blocks:** YOW-0014 (security/CDN), YOW-0015 (staff dashboard)
**Size:** L

## Decision (2026-11-30)

**Postgres is approved and ships before launch.** The staff dashboard (YOW-0015)
is now part of launch scope, so listings must become the runtime source of truth
before the site goes live. There is no static-fixture-only launch.

Locked constraints:

- **Hosting:** serverless on Vercel. No self-managed database server.
- **Provider:** Neon Postgres through the Vercel Marketplace, using its
  serverless driver. **Supabase is explicitly excluded.**
- **ORM:** Drizzle ORM + `drizzle-kit` migrations, using the Neon driver.
- **Scope of the database:** listings, floor plans, image metadata/keys,
  districts, audit log. Image bytes stay in Cloudflare R2; Postgres never stores
  binaries.
- **Auth:** a single shared admin password for the dashboard (YOW-0015), so this
  ticket does **not** add user or session tables.
- **Seed conversion:** every hardcoded listing, floor plan, district, and image
  reference moves into an idempotent seed script. Fixtures remain in the repo as
  test data only.

The database is not primarily about browser search speed — 1,000 listings can
still be filtered client-side if the payload is slimmed and search text is
pre-normalized. The database is required because the dashboard needs a durable
write target: the deployed build is immutable and Vercel functions have no
persistent filesystem. Page weight, pagination and content freshness are
additional benefits.

> **Amendment 2026-12-01 (YOW-0015 follow-up):** district names, wards and
> street addresses are Vietnamese proper nouns, not translated copy. Migrations
> `0003`/`0004` replace `districts.name_vi/name_en` with `name`, and
> `listings.street_vi/street_en/ward_vi/ward_en` with `street`/`ward`. The
> schema sketches below show the original proposal.

## Goal

Replace the fixture-backed listing repository with a serverless Postgres
database before launch, move filtering, sorting and pagination to the server,
and seed the current mock data without changing the UI contracts. Media bytes
stay in Cloudflare R2; Postgres stores metadata and object keys only.

YOW-0000 originally excluded a database from the first release. The decision
changed on 2026-11-30: the staff dashboard is now a launch feature, so this
ticket and YOW-0015 precede deployment (YOW-0017). YOW-0007's 300–500 listing
threshold is no longer the trigger; the dashboard is.

## Why now

- The staff dashboard needs a durable write target. Vercel's deployed build is
  immutable, so listings cannot be edited in place.
- Launch now includes listing editing, so the public site must read the same
  database the dashboard writes to.
- Server-side filtering and pagination remove the full-dataset payload that the
  static-first prototype shipped to every visitor.
- Keeping fixtures as the launch source would make every content change a code
  deploy, which contradicts the dashboard requirement.

## Decisions

1. **Provider — decided.** Neon Postgres via the Vercel Marketplace
   (serverless driver, branching, scale-to-zero). Do not use Supabase or a
   self-managed database.
2. **ORM / query layer — decided.** Drizzle ORM + `drizzle-kit` migrations.
   Use Neon's serverless driver (`@neondatabase/serverless` with Drizzle's
   `neon-http` for reads and a pooled/WebSocket connection for transactional
   writes), not a long-lived `pg` pool.
3. **Serverless connection handling.** Vercel functions must not exhaust
   connections. Use the pooled connection string at runtime, the direct URL
   only for migrations, one connection per invocation, and keep transactions
   short. Document the preview-branch setup so Vercel previews do not write to
   production data.
4. **Rendering strategy — decided.** Server Components read `searchParams` and
   query Postgres per navigation. Filter state stays in the URL, but filtering,
   sorting and pagination happen server-side. Remove `ResultsExplorer`'s local
   `applyFilters` path; keep `predicates.ts` for parity tests.
5. **Cache policy.** Per-filter results are cached briefly (e.g. 30–60s) with
   tag invalidation on writes. Cloudflare cache rules must key on the filter
   query for `/buy` and `/rent`; the old "ignore query string" rule is removed.
   Dashboard writes invalidate the affected public pages.
6. **Publication workflow.** Draft/published/archived status is added now, so
   public queries filter on `status = 'published'` and YOW-0015 does not require
   a second migration. `listed_at` is set on first publish unless staff
   explicitly backdate it.
7. **Write-path ownership.** This ticket owns schema and migrations.
   YOW-0015 owns the shared-password auth and the editing UI. The audit log is
   defined in YOW-0015 and references `listings.id`; it does not add user or
   session tables because there is one shared admin identity.

## Schema proposal

All prices are integer VND; rents are monthly. Text content is bilingual in
adjacent columns (simplest to query and seed) rather than JSONB.

```sql
-- lookup
create table districts (
  id          text primary key,          -- 'hai-chau'
  name_vi     text not null,
  name_en     text not null,
  lat         numeric(9,6) not null,
  lng         numeric(9,6) not null
);

create table listings (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique,
  kind             text not null check (kind in ('sale','rent')),
  listing_type     text not null check (listing_type in ('single','building')),
  property_type    text not null,
  district_id      text not null references districts(id),
  title_vi         text not null,
  title_en         text not null,
  description_vi   text not null,
  description_en   text not null,
  street_vi        text not null,
  street_en        text not null,
  ward_vi          text not null,
  ward_en          text not null,
  lat              numeric(9,6) not null,
  lng              numeric(9,6) not null,
  listed_at        timestamptz not null,
  featured         boolean not null default false,
  -- publication workflow (used by YOW-0015)
  status           text not null default 'draft'
                     check (status in ('draft','published','archived')),
  published_at     timestamptz,
  archived_at      timestamptz,
  version          integer not null default 1,  -- optimistic concurrency
  -- single listings only
  price_vnd        bigint,
  area_m2          numeric(8,2),
  beds             smallint,
  baths            numeric(3,1),
  -- building listings only
  units_available  integer,
  amenities        text[] not null default '{}',
  views            text[] not null default '{}',
  search_vector    tsvector,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint single_has_numbers check (
    listing_type <> 'single' or (price_vnd is not null and area_m2 is not null)
  ),
  constraint published_has_date check (
    status <> 'published' or published_at is not null
  )
);

create table floor_plans (
  id          uuid primary key default gen_random_uuid(),
  listing_id  uuid not null references listings(id) on delete cascade,
  name_vi     text not null,
  name_en     text not null,
  beds        smallint not null,
  baths       numeric(3,1) not null,
  area_m2     numeric(8,2) not null,
  price_vnd   bigint not null,
  available   integer not null check (available >= 0),
  sort_order  smallint not null default 0
);

create table listing_images (
  id            uuid primary key default gen_random_uuid(),
  listing_id    uuid not null references listings(id) on delete cascade,
  storage_key   text,                    -- R2 key of the public derivative, e.g. listings/<slug>/<hash>-1200.avif
  original_key  text,                    -- R2 key in the private yow-originals bucket
  external_url  text,                    -- temporary: Unsplash while content is mock
  width         integer not null,
  height        integer not null,
  blur_data_url text not null,
  alt_vi        text not null,
  alt_en        text not null,
  sort_order    smallint not null default 0,
  is_cover      boolean not null default false,
  constraint image_has_source check (
    (storage_key is null) <> (external_url is null)
  )
);
```

### Summary ranges

`getListingSummary` today is pure TS. Keep the same output contract as a SQL
view so filtering and sorting stay in the database:

```sql
create view listing_summary as
select l.id, l.slug, l.kind, l.status, l.featured, l.listed_at,
       coalesce(min(p.price_vnd), l.price_vnd) as min_price_vnd,
       coalesce(max(p.price_vnd), l.price_vnd) as max_price_vnd,
       coalesce(min(p.area_m2), l.area_m2)   as min_area_m2,
       coalesce(max(p.area_m2), l.area_m2)   as max_area_m2,
       coalesce(max(p.beds), l.beds)         as max_beds,
       coalesce(max(p.baths), l.baths)       as max_baths
from listings l
left join floor_plans p on p.listing_id = l.id
group by l.id;
```

Filter semantics must stay identical to YOW-0004: bed/bath are "at least",
price/area are range overlap.

### Search

- Enable `unaccent` + `pg_trgm` (supported by Neon).
- Maintain `search_vector` from title, description, street, ward, district
  names and taxonomy labels in both locales; refresh via trigger or on write.
- `q` matches with `search_vector @@ websearch_to_tsquery(...)` plus an
  `unaccent(...) ilike` fallback so Vietnamese diacritics are optional.
- Indexes: `slug`, `(status, kind, listed_at desc)`, `district_id`,
  `(min_price_vnd, max_price_vnd)` on the summary view, GIN on `amenities`,
  `views` and `search_vector`.
- Every public read path filters `status = 'published'`; draft and archived
  rows are visible only to the dashboard (YOW-0015) and previews.

### Pagination

Cursor pagination on `(sort_key, id)` with a page size of 24–48. Required
before this ticket ships; client-side "show everything" is the thing being
retired. Map pins may use a lighter projection query (`id, slug, lat, lng,
price`) rather than full listing rows.

## Seeding (hardcoded data conversion)

This is the migration path for the current mock data. Nothing that represents a
listing, building, floor plan, district or image should remain hardcoded at
runtime.

- **Source inventory:**
  - `src/lib/data/sale.ts` + `rent.ts` → `listings` + `floor_plans`.
  - `src/lib/data/districts.ts` → `districts`.
  - `src/lib/data/images.ts` → `listing_images` rows and the R2 object keys.
  - `src/lib/data/taxonomy.ts` → **stays in code**. Amenity/view/property-type
    labels are UI vocabulary, not listing data; only their codes are stored on
    listings.
  - `ALL_LISTINGS` → removed from the runtime path; retained only as test data.
- Write an idempotent `npm run db:seed` that upserts by `slug` / natural key and
  can be run repeatedly without duplicating rows. It must also support a
  `--reset` flag for local development only.
- Seed exactly the current 40 listings (24 sale, 16 rent, 3 buildings) and their
  floor plans, with `status = 'published'` and `published_at = listed_at`, so
  parity tests can compare DB output with fixtures.
- Seed images as `external_url` from the existing Unsplash pool initially. When
  the R2 upload pipeline is ready (YOW-0014/YOW-0015), backfill `storage_key`
  and `original_key` and clear `external_url`; the check constraint keeps
  exactly one public source per row.
- Seed media metadata (width, height, blur placeholder, alt text) alongside
  each row so the UI never falls back to `/_next/image`.
- Add a seed verification test: counts, unique slugs, `unitsAvailable` sums,
  published status, and every image having exactly one source.
- Keep the fixtures in the repo after migration; they are the expected-output
  fixtures for parity tests, not the production data source.

## Media (R2) — storage rules

Already specified in YOW-0014; reiterated because the database points at it:

| Bucket          | Visibility | Domain           | Contents                                |
| --------------- | ---------- | ---------------- | --------------------------------------- |
| `yow-originals` | private    | —                | original uploads                        |
| `yow-public`    | public     | `cdn.<domain>`   | AVIF/WebP derivatives, video, manifests |
| `yow-tiles`     | public     | `tiles.<domain>` | versioned `.pmtiles`                    |

- **Never store image bytes in Postgres.** Store `storage_key` only.
- **Do not store absolute public URLs** (`https://cdn.example.com/...`) in
  rows. Derive them at read time: `${NEXT_PUBLIC_MEDIA_BASE_URL}/${storage_key}`.
  Domain changes and preview/production splits then need no data migration.
- **Never store presigned URLs**; they expire. Sign at read time if a private
  asset is ever needed.
- Use content-hashed, immutable keys (`listings/my-khe-villa-01/8f3a2c-1200.avif`)
  so CDN caching is `immutable` and replacing a photo creates a new key.
- Keep originals private; only derivatives are public.
- Video follows the same pattern (`listings/<slug>/<hash>-1080.mp4` + poster
  key). PMTiles are referenced by versioned URL, not per-listing keys.

## Repository & UI changes

- Keep the async repository signatures (`getListings`, `getListingBySlug`,
  `getFeaturedListings`, `getSimilarListings`, `getDistricts`) so pages and
  cards do not change. Swap the implementation to SQL.
- Remove the client-side filtering path:
  - `ResultsExplorer` reads and updates `searchParams`; the server component
    re-runs the Postgres query on navigation instead of `applyFilters` running
    in the browser.
  - `ResultsView`/`FilterBar` stay; `nuqs` can remain for URL state, but it must
    drive server navigation. Debounce the text input only; numeric/toggle
    filters can navigate immediately.
- Keep `predicates.ts` and `summary.ts` for parity tests and non-search uses.
- Add loading/skeleton states for server-rendered result changes; keep the
  current empty state and count.
- YOW-0014 implements the new cache rules: `/buy` and `/rent` HTML now varies
  by query string, so cache keys include the filter state (or the route bypasses
  the old "ignore query" rule). Do not leave the old rule in place.
- Add write-path hooks that YOW-0015 calls after publish/unpublish/archive:
  revalidate the listing tag/paths, refresh `listing_summary`, and purge the
  affected Cloudflare HTML cache. Keep this in one module so the dashboard
  does not hand-roll invalidation.

## Tests & acceptance criteria

- [ ] Migrations run cleanly on a fresh database; `db:seed` is idempotent.
- [ ] Seeded data matches the current fixtures: 40 listings, 3 buildings,
      floor-plan counts and `unitsAvailable` sums, unique slugs.
- [ ] A parity suite runs every filter/sort combination against fixtures and
      the database and asserts identical IDs and order.
- [ ] Bed/bath "at least" and price/area "overlap" semantics are covered,
      including buildings.
- [ ] `q` finds listings with and without Vietnamese diacritics, in VI and EN.
- [ ] Pagination is stable and deterministic; no duplicate/missing rows
      between pages.
- [ ] No runtime code imports `SALE_LISTINGS`, `RENT_LISTINGS`, `ALL_LISTINGS` or
      the fixture arrays; every public read goes through the repository/DB.
- [ ] `db:seed` converts listings, floor plans, districts and image references;
      taxonomy labels intentionally stay in code.
- [ ] Listing detail, home featured row and similar listings read from the DB.
- [ ] Public queries return only `status = 'published'` rows; draft and
      archived rows are invisible on every public route and sitemap.
- [ ] A written listing is visible on the public site after the documented
      revalidation/purge path, with no manual deploy.
- [ ] No image bytes or absolute media URLs in Postgres; every image row
      resolves through `NEXT_PUBLIC_MEDIA_BASE_URL`.
- [ ] A production build has no `/_next/image` requests and images carry
      width/height so CLS stays under budget.
- [ ] p95 query latency < 100ms at 10× the launch dataset (synthetic).
- [ ] Runtime uses the pooled Neon URL, migrations use the direct URL, and no
      database credential appears in the client bundle.
- [ ] Vercel preview deployments use a Neon branch and cannot write production.
- [ ] Search input debounces; rapid filter changes never render out-of-order or
      stale results.
- [ ] Cache rules and invalidation are documented; Cloudflare no longer serves
      unfiltered `/buy` HTML to filtered requests.
- [ ] Rollback path: keep the fixture repository behind a flag until parity
      is verified in production.

## Deployment (Vercel + Neon)

- **Provider:** Neon Postgres connected through the Vercel Marketplace, created
  in the closest region to the Vercel functions (Singapore/APAC). No Supabase,
  no self-managed Postgres.
- **Env vars (server-only):** `DATABASE_URL` (pooled, used by Vercel functions)
  and `DIRECT_URL` (unpooled, used only by migrations). Never prefix either
  with `NEXT_PUBLIC_`.
- **Preview branches:** use Neon's Vercel integration so each preview deployment
  gets its own database branch. Previews must never write to production.
- **Migrations:** commit `drizzle-kit` migrations and run them in CI or a
  deliberate deploy step. Do not run migrations on every request or from a
  client-triggered action.
- **Connections:** use the Neon serverless driver; keep transactions short and
  set a statement timeout. Do not hold a long-lived `pg` pool in a serverless
  function.
- **Backups:** enable Neon point-in-time recovery/branching and document a
  restore drill before the dashboard can edit production data.

## Resolved decisions (2026-11-30)

- **Map viewport queries (`bbox`): no, not in this ticket.** The map renders the
  same filtered result set as the list. Add viewport/bbox querying only if pin
  density or a "search this area" feature requires it; the map ticket already
  covers clustering. This avoids a second query path and cache key.
- **Listing revisions: no separate table for v1.** The append-only audit log
  (YOW-0015) records what changed, and Neon PITR/branching covers disaster
  recovery. Add a `listing_revisions` table only if staff need per-version
  restore in the UI.

No open questions remain for this ticket.
