# YOW Realty — Initial Website Plan (Overview)

**Status:** Approved — launch scope updated 2026-11-30 (Postgres + staff dashboard included)
**Date:** 2026-11-28 (updated 2026-11-30)
**Scope:** First public release of a Zillow-inspired real estate site for Da Nang, Vietnam.
**Location of these files:** `docs/tickets/` in the repo, versioned with the code.

---

## 1. Product summary

A bilingual (Vietnamese default, English optional) marketing + search site for a Da Nang real estate business. Visitors browse homes for sale or rent, filter them, view them on a map, open a listing, and contact the agent. There is **no public authentication** and no saved-homes account system. Listings live in serverless Postgres and are managed through a password-protected staff dashboard; the initial typed mock data becomes the database seed.

Design target is Zillow's information hierarchy, with deliberate differences:

- Logo is centered in the header (Zillow's is left).
- "Sign in" is replaced by a Contact link (no accounts in this release).
- No left-hand category sidebar on search results.
- Buy/Rent in the header are plain links, not hover menus.
- No "Save search" button.

## 2. Locked decisions

| Area           | Decision                                                                                                                          |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Framework      | Next.js 16.4.6, App Router, TypeScript, `src/` dir, Turbopack                                                                     |
| Styling        | Tailwind CSS v4 (4.3.3) + shadcn/ui (Radix primitives)                                                                            |
| Fonts          | Playfair Display (headings) + Inter (body/UI), both with Vietnamese subsets; custom brand font slot remains                       |
| i18n           | `next-intl`, locales `vi` (default) and `en`, URL-prefixed (`/vi/...`, `/en/...`)                                                 |
| Locale default | `/` always redirects to `/vi`; no Accept-Language auto-detect                                                                     |
| Currency       | Canonical data in VND. VI displays VND. EN displays approximate USD via one configurable rate constant                            |
| Area           | Canonical data in m². VI displays m². EN displays sqft                                                                            |
| Auth           | No public accounts. Staff dashboard uses one shared password (signed cookie); header top-right remains a Contact link             |
| Database       | Neon serverless Postgres via the Vercel Marketplace; Drizzle ORM + migrations; no Supabase                                        |
| Listings data  | Postgres listings (~40 seeded from current fixtures, incl. 3 apartment buildings) behind the async repository                     |
| Apartments     | Modeled as buildings with individual units; cards show ranges + units available (Zillow behavior)                                 |
| Map            | MapLibre GL + self-hosted Protomaps **PMTiles** archive on Cloudflare R2 (no tile vendor, no key)                                 |
| Rendering      | Static/revalidated home + detail; `/buy`/`/rent` server-render Postgres queries with URL filter state; contact + `/admin` dynamic |
| Edge & DDoS    | Cloudflare proxy in front of Vercel (WAF, DDoS mitigation, HTML/asset cache); R2 for images, video, and tiles                     |
| Hosting plan   | Vercel **Hobby** for now (non-commercial risk accepted); upgrade trigger documented. Cloudflare Free + R2 free tier               |
| Contact form   | Next.js Server Action + Cloudflare Turnstile + Resend email. No inquiry storage                                                   |
| Images         | Pre-generated responsive derivatives on R2 behind `cdn.<domain>`; Unsplash only as placeholder content                            |
| Deployment     | Vercel Hobby + Cloudflare DNS/proxy; R2 custom domains for `cdn` and `tiles`                                                      |
| Testing        | Vitest + Testing Library for logic/components; optional Playwright smoke at the end                                               |

> Launch scope includes Postgres and the shared-password staff dashboard. There
> are no public accounts; the database exists to store listings and edit them
> before launch (YOW-0013 → YOW-0015).

## 3. Tech stack

- **Next.js 16.4.6** / React 19 / TypeScript strict. Note Next 16 specifics: `params` and `searchParams` are Promises, `next lint` is gone (use `eslint .`), routing middleware lives in `proxy.ts`, Turbopack is the default bundler.
- **Tailwind v4**: CSS-first config in `globals.css` (`@import "tailwindcss"` + `@theme`), no `tailwind.config.js`.
- **shadcn/ui**: New York style, neutral base, CSS variables. Components are copied into `src/components/ui` and owned by us.
- **next-intl v4**: locale routing, server-rendered messages, ICU plurals, typed message keys.
- **MapLibre GL 6.x** + **react-map-gl 8.x** (maplibre entry point), client-only, with **`pmtiles`** + **`@protomaps/basemaps`** for a self-hosted vector basemap.
- **`nuqs`** for URL state (filters); filter changes trigger server-side Postgres queries, not full dataset downloads.
- **Neon Postgres** (Vercel Marketplace) + **Drizzle ORM**/`drizzle-kit` + `@neondatabase/serverless`; no Supabase.
- **Cloudflare** (proxy, WAF, cache, Turnstile) and **R2** (images, video, tiles), with **`sharp`** used offline/on upload to generate image derivatives.
- **Shared-password admin auth**: `ADMIN_PASSWORD_HASH` + signed `HttpOnly` cookie; no auth library or user tables.
- **react-hook-form + zod** for the contact form, with zod reused in the server action.
- **Resend** + **@marsidev/react-turnstile**.
- **Vitest + @testing-library/react** for unit/component tests.
- **Vercel Analytics + Speed Insights** (free, one-line).

## 4. Routes

| Route                                  | Purpose                                            |
| -------------------------------------- | -------------------------------------------------- |
| `/`                                    | 307 redirect to `/vi`                              |
| `/[locale]`                            | Home                                               |
| `/[locale]/buy`                        | Search results, listing type = For sale            |
| `/[locale]/rent`                       | Search results, listing type = For rent            |
| `/[locale]/homes/[slug]`               | Listing detail (stub-quality but complete)         |
| `/[locale]/contact`                    | Contact page + form                                |
| `/[locale]/privacy`, `/[locale]/terms` | Placeholder legal pages (flagged for legal review) |
| `/[locale]/not-found`, error boundary  | Localized 404 / error                              |
| `/admin`, `/admin/login`               | Staff dashboard + shared-password login            |
| `/admin/listings`, `/admin/listings/*` | Listing table, editor, preview, publish controls   |

`locale` ∈ `vi | en`. Both language trees are generated; home/detail can be
revalidated, while `/buy` and `/rent` query Postgres per request. `/admin` is
unlocalized, password-protected, `noindex`, and excluded from the sitemap.

## 5. Localization rules

- All UI copy lives in `src/messages/vi.json` and `src/messages/en.json`, namespaced (`nav`, `home`, `filters`, `listing`, `contact`, `footer`, `validation`, `seo`).
- Listing content (titles, descriptions, addresses) is stored bilingually in Postgres (`*_vi` / `*_en` columns) and entered through the dashboard.
- **Prices**: stored as integer VND (sale total or monthly rent). `formatPrice(vnd, locale)` renders `4.200.000.000 ₫` for VI and `$161,538` for EN. `formatPriceShort` renders `4,2 tỷ` / `$165K` for cards and map pills.
- **FX**: `VND_PER_USD` from `NEXT_PUBLIC_VND_PER_USD` with a default of `26000`. EN prices are approximate; show a one-line "Approximate conversion" note in the footer and near the price filter.
- **Area**: stored as number m². EN converts with `m2 * 10.7639`, rounded to the nearest whole sqft.
- **Price filters** are defined as VND boundaries and converted for EN labels, so the underlying filter values never drift. Sale and rent use different buckets (sale: hundreds of millions to tens of billions; rent: millions per month).
- **Language switcher**: header dropdown showing an SVG flag + label (`Tiếng Việt`, `English`). Use `country-flag-icons`, not emoji flags (Windows does not render emoji flags). Switching preserves the current path, query string, and scroll position.
- **Formatting is always called with an explicit locale**, never inferred at runtime, to avoid server/client hydration mismatches.
- **SEO**: `hreflang` alternates for `/vi` and `/en`, localized metadata, `lang` attribute on `<html>`.

## 6. Listing domain model

```ts
type LocalizedText = { vi: string; en: string };
type ListingKind = "sale" | "rent";
type PropertyType =
  "house" | "townhouse" | "villa" | "apartment" | "shophouse" | "land";
type DistrictId =
  | "hai-chau"
  | "son-tra"
  | "ngu-hanh-son"
  | "thanh-khe"
  | "lien-chieu"
  | "cam-le"
  | "hoa-vang";
type Amenity =
  | "pool"
  | "gym"
  | "elevator"
  | "parking"
  | "furnished"
  | "balcony"
  | "security";
type ViewId = "sea" | "river" | "city" | "mountain";

interface ListingBase {
  id: string;
  slug: string;
  kind: ListingKind;
  propertyType: PropertyType;
  title: LocalizedText;
  description: LocalizedText;
  address: { street: LocalizedText; ward: LocalizedText; district: DistrictId };
  coords: { lat: number; lng: number };
  amenities: Amenity[];
  views: ViewId[];
  images: { url: string; alt: LocalizedText }[];
  listedAt: string;
  featured?: boolean;
}

type Listing =
  | (ListingBase & {
      listingType: "single";
      priceVnd: number;
      areaM2: number;
      beds: number;
      baths: number;
    })
  | (ListingBase & {
      listingType: "building";
      units: Unit[];
    });

interface Unit {
  id: string;
  name: string;
  floor: number;
  beds: number;
  baths: number;
  areaM2: number;
  priceVnd: number;
  status: "available" | "reserved" | "sold" | "rented" | "off_market";
  ownerType: "developer" | "individual";
}
```

**Apartment semantics (Zillow-like):** a building is one listing; each physical unit is a row under it. `getListingSummary(listing)` returns `min/max` for price, area, beds, baths and is the single source used by cards, filters, sorting and the map. For single listings min = max. Building ranges use available units (falling back to all units when everything is sold). Filtering uses **range overlap** (e.g. `beds=2` matches a building whose available units include a 2-bed unit; a max-price filter matches if any available unit falls under it). The detail page lists individual units with availability. Hearts/favorites are intentionally absent because there are no public accounts.

## 7. Filter specification (traceability to your notes)

| Your note                                            | Implementation                                                                     |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Header Buy/Rent links top-left                       | `Buy` → `/buy`, `Rent` → `/rent`, active styling                                   |
| Sign in top-right                                    | Replaced by `Contact` link to `/contact`                                           |
| Logo top-center                                      | 3-column header grid                                                               |
| Hero image + copy + search bar left                  | Full-bleed image, gradient overlay, left-aligned H1/copy/search                    |
| Don't know what else to add                          | Trust stats, featured listings, contact CTA (chosen)                               |
| Buy page keeps header                                | Shared app shell                                                                   |
| No left sidebar                                      | Search results use map + list only                                                 |
| Search + filter bar below header                     | Sticky filter bar, see §7 rows below                                               |
| First dropdown: For sale / For rent, no Sold         | `Select`, value derived from the route; switching routes toggles mode              |
| Price filter, no histogram/count                     | Popover with Min/Max selects                                                       |
| Bed & bath dropdown, no counts                       | Popover with two pill columns                                                      |
| Property type dropdown                               | Popover with checkboxes (localized Da Nang set)                                    |
| All filters modal, no Location/commute               | Dialog with Amenities, Views, Size, Keywords                                       |
| Amenities section                                    | 7 checkboxes: Hồ bơi, Gym, Thang máy, Chỗ đậu xe, Nội thất, Ban công, An ninh 24/7 |
| Views section                                        | 4 checkboxes: Biển, Sông, Thành phố, Núi                                           |
| Property details: only Size, then Keywords at bottom | Size min/max only; no lot size, year built, days on market, status, tours          |
| No save search                                       | Omitted                                                                            |
| Map left, listings right, responsive                 | Desktop split ~60/40 with independent scroll; mobile list + map sheet              |
| Buy/Rent sets first dropdown                         | `/buy` → sale, `/rent` → rent                                                      |

Property type values are adapted from Zillow's US set to Da Nang: **Nhà riêng** (house), **Nhà phố** (townhouse), **Căn hộ** (apartment/condo), **Biệt thự** (villa), **Shophouse**, **Đất nền** (land). Easy to change in one enum if you prefer Zillow's exact labels.

## 8. Ticket sequence

Each ticket must pass its acceptance criteria before the next begins.

| ID                                          | Title                          | Outcome                                                                         | Size |
| ------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------- | ---- |
| [YOW-0001](./YOW-0001-foundation.md)        | Foundation & tooling           | Next.js 16 + Tailwind 4 + shadcn + tests running                                | S    |
| [YOW-0002](./YOW-0002-localization.md)      | Localization, currency & units | `/vi` and `/en` routes, formatters, language switch plumbing                    | M    |
| [YOW-0003](./YOW-0003-brand-and-shell.md)   | Brand system & app shell       | Tokens, logo slots, header, footer, mobile nav                                  | M    |
| [YOW-0004](./YOW-0004-listings-data.md)     | Listing model & mock data      | Types, ~40 Da Nang fixtures, repository, invariant tests                        | M    |
| [YOW-0005](./YOW-0005-listing-card.md)      | Listing card & primitives      | Card variants including apartment ranges                                        | M    |
| [YOW-0006](./YOW-0006-home-page.md)         | Home page                      | Hero, stats, featured, contact CTA                                              | M    |
| [YOW-0007](./YOW-0007-results-page.md)      | Buy/Rent results page          | Routes, URL state, 60/40 map+list, count/empty/skeleton                         | L    |
| [YOW-0008](./YOW-0008-filter-bar.md)        | Quick filters                  | Search, type, price, beds/baths, property type, sort                            | L    |
| [YOW-0009](./YOW-0009-all-filters-modal.md) | All-filters modal              | Amenities, Views, Size, Keywords, apply/clear                                   | M    |
| [YOW-0010](./YOW-0010-map.md)               | Map & PMTiles                  | PMTiles pipeline, MapLibre, price pills, popups, mobile sheet                   | L    |
| [YOW-0011](./YOW-0011-property-detail.md)   | Property detail stub           | Gallery, specs, floor plans, contact CTA, JSON-LD                               | L    |
| [YOW-0012](./YOW-0012-contact.md)           | Contact & captcha              | Turnstile + Resend server action, validation, states                            | M    |
| [YOW-0013](./YOW-0013-listings-database.md) | Listings database & seed       | Neon + Drizzle, fixture-to-seed conversion, server-side search/pagination       | L    |
| [YOW-0014](./YOW-0014-security-and-cdn.md)  | Security, caching & media CDN  | Cloudflare proxy/cache, R2 media pipeline, headers/CSP, rate limits, spend caps | L    |
| [YOW-0015](./YOW-0015-staff-dashboard.md)   | Password-protected dashboard   | Shared password, listing/photo editing, publish/archive, audit log              | XL   |
| [YOW-0016](./YOW-0016-seo-and-quality.md)   | SEO, a11y & analytics          | Metadata, DB sitemap, JSON-LD, 404/error, Lighthouse pass                       | M    |
| [YOW-0017](./YOW-0017-deploy.md)            | Vercel deployment & launch     | Envs, DNS/proxy, Neon migrations/seed, admin smoke, launch checklist            | S    |

YOW-0001–0009 are complete and unchanged. Their cross-references still use the
original 0001–0015 numbering and are treated as historical. YOW-0010–0012 build
the public pages against the repository interface; YOW-0013 swaps the data
source to Postgres. The launch ticket (YOW-0017) is last, after the dashboard,
database, security, and SEO work are done.

## 9. Quality gate (every ticket)

- `eslint .` — no errors
- `tsc --noEmit` — no errors
- `npm run build` — succeeds
- `vitest run` — passes
- Manual check at 375px, 768px, 1280px in both VI and EN
- No hydration warnings in the console
- Keyboard-only pass over any new interactive UI
- No hardcoded user-facing English/Vietnamese strings in components
- No new `/_next/image` requests in production (media is pre-generated on R2)
- Any new dynamic endpoint has an edge rate limit and a documented abuse path

## 10. Out of scope for this release

- Public authentication/accounts, saved homes, saved searches (staff use one shared password)
- Real listing ingestion, MLS/CRM integration, agent CRM, public user-submitted listings
- Per-user admin roles, individual audit attribution, scheduled publishing
- Mortgage calculator
- Location autocomplete/geocoding, "search this area", drawing on the map
- Listing photo carousels/lightbox (single image + count for now)
- Property video player (the R2 pipeline supports video; no player UI in this release unless requested)
- Native apps, dark mode, additional languages beyond VI/EN
- Email marketing, chat widgets, reviews

## 11. Risks & open decisions

1. **Self-hosted tiles are an operational commitment.** PMTiles removes vendor fees, licensing limits, and watermarks, but we own the archive: extract it, host it on R2 with CORS + HTTP range requests, and refresh it as OSM changes. A stale archive means missing new roads/buildings; a server that ignores `Range` requests makes the map unusable. YOW-0010 covers extraction and dev; YOW-0014/0017 verify production hosting (`206` responses, immutable caching) and schedule refreshes. Local development needs no account because it falls back to `/tiles/da-nang.pmtiles`.
2. **FX rate drift.** A static VND→USD rate means EN prices are approximate. Add the disclaimer and a one-line place to update the rate; do not display both currencies as if exact.
3. **Vietnamese typography.** Playfair Display + Inter and the single-family fallback (Be Vietnam Pro) all publish a `vietnamese` subset. Avoid DM Serif Display, Sora, Outfit, Figtree, and Instrument Sans unless they add one — they do not cover Vietnamese today. Playfair is display-only; never set body copy in it. If a custom brand font is adopted later, verify the string `Đà Nẵng — căn hộ view biển, giá 4,2 tỷ` in the actual file before wiring it in.
4. **Fake trust numbers.** Stats such as "1,200 clients" are placeholders. They must be replaced with verifiable figures before launch (advertising/consumer-protection risk in Vietnam), and brokerage license details should appear in the footer.
5. **Stock photography.** Unsplash hotlinks are mock content only; real property photography is a launch requirement.
6. **Listing content and SEO.** Detail pages stay `noindex` until staff have entered and reviewed real listings (`NEXT_PUBLIC_ALLOW_INDEXING`). Drafts and archived listings must never reach the sitemap, metadata, or search.
7. **Search is text-only.** No address geocoding or autocomplete in this release; the `q` parameter filters titles/addresses/keywords server-side against Postgres. No "search this area" or map drawing.
8. **Denial-of-wallet / DDoS.** On Hobby there is no overage billing, so an attack costs $0 at Vercel but can pause the project; cached HTML and R2 assets keep most of the site serving. R2 has zero egress, so its exposure is bounded to operations and storage. The real protections are edge caching, Cloudflare WAF/rate limits, normalized filter cache keys, and keeping only contact + admin endpoints dynamic.
9. **Vercel Hobby is non-commercial.** The free plan is for personal/non-commercial use. It's being accepted for now, but the upgrade trigger should be explicit: first paid marketing, sustained traffic, or any need for Vercel Firewall/Spend Management.
10. **Direct-to-Vercel bypass.** The `*.vercel.app` production alias remains publicly reachable and does not pass through Cloudflare. Vercel's own DDoS mitigation still applies, but the cache/WAF rules do not. Watch it in Vercel analytics; if it becomes a target, move static hosting to Cloudflare Pages/Workers or upgrade for firewall rules.
11. **Image optimizer abuse.** Vercel bills per image transformation, and a crawler varying URL/width can inflate it. Images are pre-generated on R2 and served through a custom loader; `/_next/image` is not used in production.
12. **Cloudflare in front is another config surface.** Full (strict) TLS, no Rocket Loader/Auto Minify, deliberate HTML cache rules, and `CF-Connecting-IP` for rate limits. Test previews and Server Actions through the proxy before launch.
13. **R2 is object storage, not a media platform.** No built-in resizing, transcoding, or adaptive streaming. Derivative generation is offline or part of the admin upload job, and video stays a small, controlled set until Cloudflare Stream (or HLS) is justified.
14. **The database and dashboard are new operational surfaces.** Neon adds backups, connection limits, migrations, and preview branches; the dashboard adds an authenticated write path and image uploads. YOW-0013/0015 cover them, and YOW-0017 verifies production.
15. **The shared admin password has no per-person attribution.** That is accepted for a small team. Revisit with individual accounts if staff grows, a mistake needs attribution, or the password is shared too widely.

## 12. Environment variables

| Variable                         | Used by                      | Notes                                                                                   |
| -------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`           | Metadata, sitemap, canonical | `http://localhost:3000` locally                                                         |
| `NEXT_PUBLIC_VND_PER_USD`        | Currency conversion          | Default `26000`                                                                         |
| `NEXT_PUBLIC_PMTILES_URL`        | Map                          | Versioned `.pmtiles` URL (R2 custom domain); defaults to local `/tiles/da-nang.pmtiles` |
| `NEXT_PUBLIC_MEDIA_BASE_URL`     | Images/video                 | `https://cdn.<domain>` (Unsplash only for seeded placeholders)                          |
| `DATABASE_URL`                   | Postgres (runtime)           | Neon pooled connection; server-only                                                     |
| `DIRECT_URL`                     | Migrations/seed              | Neon direct connection; server-only, never in the client                                |
| `ADMIN_PASSWORD_HASH`            | Dashboard login              | Argon2id/bcrypt hash of the shared password; server-only                                |
| `ADMIN_SESSION_SECRET`           | Dashboard session cookie     | HMAC secret; rotating it invalidates all admin sessions                                 |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Contact form                 | Cloudflare Turnstile                                                                    |
| `TURNSTILE_SECRET_KEY`           | Server action                | Never exposed                                                                           |
| `RESEND_API_KEY`                 | Server action                | Resend                                                                                  |
| `CONTACT_TO_EMAIL`               | Server action                | Inbox that receives inquiries                                                           |
| `CONTACT_FROM_EMAIL`             | Server action                | Verified sender/domain                                                                  |
| `NEXT_PUBLIC_ALLOW_INDEXING`     | robots/sitemap/metadata      | `false` until launch                                                                    |
| `NEXT_PUBLIC_GA_ID`              | Optional analytics           | Only if Vercel Analytics is insufficient                                                |

## 13. How to use these tickets

1. Review and edit this overview first; the ticket details follow from it.
2. Work top to bottom. Do not start YOW-000N+1 until YOW-000N's acceptance criteria are met.
3. **No ticket starts with an open question.** Resolve it in the ticket's "Resolved decisions" section first; if it needs the owner's input, ask before implementation.
4. Keep ticket files updated: mark `Status: Done`, record the date, and note any deviation from the plan in a short "Deviations" section.
5. When a decision changes, update this overview's decision table **and** the affected ticket in the same commit.

**Open-question audit (2026-11-30):** YOW-0001–0009 have no blocking open
questions. Their deferred notes are resolved as follows: the client-hydrated
localized 404 is accepted (no rework), the fixed `--filterbar-h` height is
accepted for launch, and the client-filtered full-dataset notes in YOW-0004/0007
are superseded by YOW-0013's server-side filtering. Their cross-references to the
original 0001–0015 numbering are historical and were intentionally left
untouched. YOW-0010–0017 each now carry resolved decisions and no open
questions.
