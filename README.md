# YOW Realty

Bilingual (Vietnamese-first, English optional) real estate site for Da Nang,
Vietnam. Zillow-inspired search and listing experience, built static-first with
typed mock data behind a repository interface.

## Stack

- [Next.js 16](https://nextjs.org) (App Router, `src/`, Turbopack)
- React 19 + TypeScript (strict)
- Tailwind CSS v4 (CSS-first config in `src/app/globals.css`)
- [shadcn/ui](https://ui.shadcn.com) (new-york style, Radix primitives, neutral)
- [next-intl](https://next-intl.dev) v4 (`/vi` default, `/en`, URL-prefixed)
- Vitest + Testing Library (jsdom)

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

| Command              | Purpose                           |
| -------------------- | --------------------------------- |
| `npm run dev`        | Start the Turbopack dev server    |
| `npm run build`      | Production build                  |
| `npm start`          | Serve the production build        |
| `npm run lint`       | ESLint (`eslint .`)               |
| `npm run typecheck`  | TypeScript, no emit               |
| `npm test`           | Vitest, single run                |
| `npm run test:watch` | Vitest, watch mode                |
| `npm run format`     | Prettier + Tailwind class sorting |

## Environment

Every variable lives in [`.env.example`](./.env.example) with notes. `.env*`
files are git-ignored; commit only `.env.example`. No variables are required to
build or run the foundation placeholder.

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

## Project layout

```
src/
  app/[locale]/   # localized routes; root layout sets <html lang>
  components/
    ui/           # shadcn components we own
    layout/ home/ listings/ filters/ map/ contact/
  i18n/           # routing, request config, navigation, locale guard
  lib/
    data/ filters/ format/ i18n/ seo/
  messages/       # vi.json, en.json
  types/
  proxy.ts        # next-intl locale middleware
docs/tickets/     # implementation tickets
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
