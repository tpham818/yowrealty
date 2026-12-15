# YOW Realty

Bilingual (Vietnamese-first, English optional) real estate site for Da Nang,
Vietnam, backed by Postgres.

This file covers environment setup and day-to-day workflow. Background material
lives in [`docs/`](./docs):

| Read this                                 | For                                                |
| ----------------------------------------- | -------------------------------------------------- |
| [DOMAIN.md](./docs/DOMAIN.md)             | Listings, units, districts, filters, content rules |
| [ARCHITECTURE.md](./docs/ARCHITECTURE.md) | Data layer, schema, search, caching, security      |
| [ADMIN.md](./docs/ADMIN.md)               | Staff dashboard, auth and editor                   |
| [MEDIA.md](./docs/MEDIA.md)               | R2 buckets, derivatives, fixture import            |
| [MAP.md](./docs/MAP.md)                   | PMTiles, glyphs and the MapLibre worker            |
| [DEPLOYMENT.md](./docs/DEPLOYMENT.md)     | Vercel, Cloudflare, launch checklist               |
| [CLOUDFLARE.md](./docs/CLOUDFLARE.md)     | Edge cache rules, R2 buckets, CORS, rate limits    |
| [RUNBOOK.md](./docs/RUNBOOK.md)           | Incidents, cost alerts, rollback                   |

## Stack

- [Next.js 16](https://nextjs.org) (App Router, `src/`, Turbopack, Cache
  Components)
- React 19 + TypeScript (strict)
- Tailwind CSS v4 (CSS-first config in `src/app/globals.css`)
- [shadcn/ui](https://ui.shadcn.com) (new-york style, Radix primitives, neutral)
- [next-intl](https://next-intl.dev) v4 (`/en` default, `/vi`, URL-prefixed)
- Neon Postgres + Drizzle ORM (`@neondatabase/serverless`, `drizzle-kit`)
- Vitest + Testing Library (jsdom) + PGlite for SQL integration tests
- Playwright for the production smoke + axe suite

## Prerequisites

- Node.js 22.12 or newer (`.nvmrc` pins major 22)
- npm 10+
- Docker (local Postgres + the Neon HTTP proxy, and the e2e suite)

## Getting started

```bash
nvm use
npm ci
cp .env.example .env.local   # fill in DATABASE_URL and DIRECT_URL
docker compose up -d --wait postgres neon-proxy
npm run db:migrate
npm run db:seed
npm run dev
```

Open <http://localhost:3000> (or <http://localhost:3001> for the Compose app).
`/` redirects to `/en`; Vietnamese lives under `/vi`. UI copy is in
`src/messages/{vi,en}.json`.

## Commands

| Command                         | Purpose                                                    |
| ------------------------------- | ---------------------------------------------------------- |
| `npm run dev`                   | Start the Turbopack dev server                             |
| `npm run build`                 | Production build (needs a migrated database with listings) |
| `npm start`                     | Serve the production build                                 |
| `npm run lint`                  | ESLint (`eslint .`)                                        |
| `npm run typecheck`             | TypeScript, no emit                                        |
| `npm test`                      | Vitest, single run                                         |
| `npm run test:watch`            | Vitest, watch mode                                         |
| `npm run test:e2e`              | Run Playwright against the disposable e2e DB               |
| `npm run test:e2e:install`      | Install the Chromium browser                               |
| `npm run format`                | Prettier + Tailwind class sorting                          |
| `npm run db:generate`           | Generate a Drizzle migration                               |
| `npm run db:migrate`            | Apply migrations (`DIRECT_URL`)                            |
| `npm run db:seed`               | Upsert fixture data (idempotent)                           |
| `npm run db:seed:reset`         | Delete + reseed (local only; add `-- --confirm`)           |
| `npm run db:e2e:prepare`        | Reset the disposable e2e database + proxy                  |
| `npm run db:shorten-slugs`      | Shorten over-long slugs (dry-run or `--apply`)             |
| `npm run db:studio`             | Open Drizzle Studio                                        |
| `npm run media:build`           | Generate R2 derivatives + manifest                         |
| `npm run media:import-fixtures` | Move fixture photos into R2                                |
| `npm run secrets:check`         | Scan build output for secret values                        |
| `npm run verify:production`     | Post-deploy cache/header/tile checks                       |

## Environment

Every variable lives in [`.env.example`](./.env.example) with notes. `.env*`
files are git-ignored; commit only `.env.example`.

- `DATABASE_URL` is required for `npm run dev` and `npm run build`.
- Migrations and the seed also need `DIRECT_URL`.
- `npm test` needs no database: it runs against in-process PGlite.
- `npm run test:e2e` resets a disposable `yowrealty_e2e` database and its own
  Neon proxy, so it never touches the developer database in `.env.local`.

## Local database

The app always uses Neon's HTTP driver, so local development runs Postgres 17
behind a local Neon proxy. Both come from
[`docker-compose.yml`](./docker-compose.yml):

```bash
docker compose up -d --wait postgres neon-proxy
npm run db:migrate
npm run db:seed
```

- **Database GUI:** host `127.0.0.1`, port `5434`, database `yowrealty`, user
  `yow`, password `yow`, SSL off. Connect to Postgres directly, not to the
  `neon-proxy` port.
- **Ports:** the default host ports are app `3001`, Postgres `5434`,
  `neon-proxy` `4454`, and `neon-proxy-e2e` `4455`. Override them with
  `YOW_APP_PORT`, `YOW_POSTGRES_PORT`, `YOW_NEON_PROXY_PORT`, or
  `YOW_NEON_PROXY_E2E_PORT` (also update `.env.local` for host-run commands).
- **Schema changes:** run `npm run db:generate`, then
  `docker compose up -d --build`.
- **Compose app:** `docker compose up -d --build` also runs the app and applies
  migrations before it starts. A one-shot `deps` service runs `npm ci` first when
  `package-lock.json` changed, so new packages land in the shared `node_modules`
  volume without removing any volumes. Seed once with
  `docker compose exec app npm run db:seed`.
- **Reset:** `docker compose down` keeps the database; `docker compose down -v`
  deletes the Postgres, `node_modules` and `.next` volumes.

Why the proxy exists and how the data layer works:
[ARCHITECTURE.md](./docs/ARCHITECTURE.md#data-access).

## Testing

```bash
npm test          # unit, component and PGlite SQL tests
npm run test:e2e  # disposable e2e DB + production build + Playwright
```

SQL integration tests run the real migrations and seed against in-process
PGlite, so the unit suite is fast and needs no server. The e2e suite is
self-contained but requires Docker.

Before opening a pull request, run `npm run lint`, `npm run typecheck`,
`npm test` and `npm run build`.

## Staff dashboard

```bash
# One shared password lives in server env as a bcrypt hash.
npm run admin:hash -- "<long shared password>"   # ADMIN_PASSWORD_HASH
npm run admin:secret                              # ADMIN_SESSION_SECRET
```

Next expands `$NAME` in `.env` files and bcrypt hashes contain `$`, so escape
every dollar sign when writing the hash to `.env.local`:

```bash
npm run --silent admin:hash -- "<password>" | sed 's/\$/\\$/g'
```

The dashboard lives at `/admin`. Auth, editor behaviour, photo uploads and
accepted risks are documented in [ADMIN.md](./docs/ADMIN.md).

### Blog & Insights

Published posts live in the `blog_posts` table and are edited at `/admin/blog`
with a bilingual Markdown editor and live preview. The public index
(`/[locale]/blog`) and article pages read only `published` rows. The six
fixtures in `src/lib/data/blog-fixtures.ts` are seeded only when a slug is
missing, so later dashboard edits are never overwritten by `db:seed`.

Cover uploads go to the private `originals/blog/` prefix and their public
derivatives to the separate `blog/` folder in the media bucket. The stored
value is the derivative key, resolved through the media CDN at read time.
Seed cover sources live under `scripts/fixtures/blog` and are imported once
with:

```bash
BLOG_IMPORT_DIRECT_URL=postgres://yow:yow@127.0.0.1:5434/yowrealty \
  npm run media:import-blog
```

The import script updates existing `blog_posts` rows, so run `db:seed` first in
a fresh environment. Static site art (home hero, contact panel, logos) stays in
`public/`; editorial blog images live in R2.

## Media

```bash
npm run media:build             # regenerate derivatives + manifest
npm run media:import-fixtures   # move fixture photos into R2
```

Bucket layout, derivative sizes and the fixture import are documented in
[MEDIA.md](./docs/MEDIA.md).

## Map tiles (local)

```bash
# BUILD_DATE comes from https://maps.protomaps.com/builds/
BUILD_DATE=20261125 bash scripts/fetch-tiles.sh
npm run dev   # /vi/buy or /en/rent
```

The development archive is git-ignored. Phase 1 serves a versioned copy from
R2; refreshed production archives live there too. Tiles, glyphs and the
MapLibre worker are documented in [MAP.md](./docs/MAP.md).

## Deploying

- CI runs lint, typecheck, tests and a Docker-backed build on every pull
  request and on pushes to `main`.
- Production is deployed manually; pushing to `main` does not deploy. Pull
  requests still get `noindex` previews.
- After CI is green, deploy from a clean `main` checkout with
  `vercel deploy --prod` (run `vercel link` once per checkout).
- The build needs `DATABASE_URL`, and each preview branch must be migrated and
  have listing data (a seed or a sanitized import) before its first build.

See [DEPLOYMENT.md](./docs/DEPLOYMENT.md) for the Vercel/Cloudflare setup,
environment matrix and launch checklist.

## Project layout

```text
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
    data/         # seed fixtures, taxonomy, media pool
    db/           # Drizzle schema, Neon client, seed, maintenance
    media/        # R2 derivative keys, loader, upload pipeline, manifest
    security/     # CSP + static security header rules
    filters/ format/ i18n/ listings/ seo/
  messages/       # vi.json, en.json (public site)
  types/
  proxy.ts        # locale middleware, admin guard + edge cache headers
drizzle/          # committed SQL migrations + snapshots
scripts/          # seed, media build, secret scan, verification helpers
docs/             # domain, architecture, admin, media, maps, deployment, runbook
public/brand/
```

## Conventions

- Light theme only; no dark mode or theme provider.
- No component library beyond shadcn/Radix.
- Next.js 16 specifics: `params`/`searchParams` are Promises, `next lint` is
  gone, routing middleware lives in `proxy.ts`, Turbopack is the default.
