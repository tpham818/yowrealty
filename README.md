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
