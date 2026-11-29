# YOW Realty — Initial Website Plan (Overview)

**Status:** Draft for review
**Date:** 2026-11-28
**Scope:** First public release of a Zillow-inspired real estate site for Da Nang, Vietnam.
**Location of these files:** `~/.opencode/plan/yowrealty/`. On implementation (YOW-0001) they should be copied to `docs/tickets/` in the repo so they are versioned with the code.

---

## 1. Product summary

A bilingual (Vietnamese default, English optional) marketing + search site for a Da Nang real estate business. Visitors browse homes for sale or rent, filter them, view them on a map, open a listing, and contact the agent. There is **no authentication, no database, and no admin** in this release; all listings come from typed mock data behind a repository interface so a real API can be dropped in later.

Design target is Zillow's information hierarchy, with deliberate differences:

- Logo is centered in the header (Zillow's is left).
- "Sign in" is replaced by a Contact link (no accounts in this release).
- No left-hand category sidebar on search results.
- Buy/Rent in the header are plain links, not hover menus.
- No "Save search" button.

## 2. Locked decisions

| Area           | Decision                                                                                                                           |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Framework      | Next.js 16.4.6, App Router, TypeScript, `src/` dir, Turbopack                                                                      |
| Styling        | Tailwind CSS v4 (4.3.3) + shadcn/ui (Radix primitives)                                                                             |
| Fonts          | Playfair Display (headings) + Inter (body/UI), both with Vietnamese subsets; custom brand font slot remains                        |
| i18n           | `next-intl`, locales `vi` (default) and `en`, URL-prefixed (`/vi/...`, `/en/...`)                                                  |
| Locale default | `/` always redirects to `/vi`; no Accept-Language auto-detect                                                                      |
| Currency       | Canonical data in VND. VI displays VND. EN displays approximate USD via one configurable rate constant                             |
| Area           | Canonical data in m². VI displays m². EN displays sqft                                                                             |
| Auth           | **Out of scope.** No Better Auth, no Postgres. Header top-right is a Contact link                                                  |
| Listings data  | Typed mock fixtures (~40 listings, incl. 3 apartment buildings) behind an async repository module                                  |
| Apartments     | Modeled as buildings with floor plans/units; cards show ranges + units available (Zillow behavior)                                 |
| Map            | MapLibre GL + self-hosted Protomaps **PMTiles** archive on Cloudflare R2 (no tile vendor, no key)                                  |
| Rendering      | Static-first: home, buy, rent, and detail pages generated at build; filters run in the browser; only the contact action is dynamic |
| Edge & DDoS    | Cloudflare proxy in front of Vercel (WAF, DDoS mitigation, HTML/asset cache); R2 for images, video, and tiles                      |
| Hosting plan   | Vercel **Hobby** for now (non-commercial risk accepted); upgrade trigger documented. Cloudflare Free + R2 free tier                |
| Contact form   | Next.js Server Action + Cloudflare Turnstile + Resend email. No database                                                           |
| Images         | Pre-generated responsive derivatives on R2 behind `cdn.<domain>`; Unsplash only as placeholder content                             |
| Deployment     | Vercel Hobby + Cloudflare DNS/proxy; R2 custom domains for `cdn` and `tiles`                                                       |
| Testing        | Vitest + Testing Library for logic/components; optional Playwright smoke at the end                                                |

## 3. Tech stack

- **Next.js 16.4.6** / React 19 / TypeScript strict. Note Next 16 specifics: `params` and `searchParams` are Promises, `next lint` is gone (use `eslint .`), routing middleware lives in `proxy.ts`, Turbopack is the default bundler.
- **Tailwind v4**: CSS-first config in `globals.css` (`@import "tailwindcss"` + `@theme`), no `tailwind.config.js`.
- **shadcn/ui**: New York style, neutral base, CSS variables. Components are copied into `src/components/ui` and owned by us.
- **next-intl v4**: locale routing, server-rendered messages, ICU plurals, typed message keys.
- **MapLibre GL 6.x** + **react-map-gl 8.x** (maplibre entry point), client-only, with **`pmtiles`** + **`@protomaps/basemaps`** for a self-hosted vector basemap.
- **`nuqs`** for client-side URL state (filters) without server round trips.
- **Cloudflare** (proxy, WAF, cache, Turnstile) and **R2** (images, video, tiles), with **`sharp`** used offline to generate image derivatives.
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

`locale` ∈ `vi | en`. Both language trees are statically generated at build time.

## 5. Localization rules

- All UI copy lives in `src/messages/vi.json` and `src/messages/en.json`, namespaced (`nav`, `home`, `filters`, `listing`, `contact`, `footer`, `validation`, `seo`).
- Listing content (titles, descriptions, addresses) is stored bilingually in the mock data as `{ vi, en }`.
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
      unitsAvailable: number;
      floorPlans: FloorPlan[];
    });

interface FloorPlan {
  id: string;
  name: LocalizedText;
  beds: number;
  baths: number;
  areaM2: number;
  priceVnd: number;
  available: number;
}
```

**Apartment semantics (Zillow-like):** a building is one listing, not one row per unit. `getListingSummary(listing)` returns `min/max` for price, area, beds, baths and is the single source used by cards, filters, sorting and the map. For single listings min = max. Filtering uses **range overlap** (e.g. `beds=2` matches a building whose plans include a 2-bed unit; a max-price filter matches if any unit falls under it). The detail page lists floor plans with availability. Hearts/favorites are intentionally absent because there is no auth.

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
| [YOW-0013](./YOW-0013-seo-and-quality.md)   | SEO, a11y & analytics          | Metadata, sitemap, JSON-LD, 404/error, Lighthouse pass                          | M    |
| [YOW-0014](./YOW-0014-security-and-cdn.md)  | Security, caching & media CDN  | Cloudflare proxy/cache, R2 media pipeline, headers/CSP, rate limits, spend caps | L    |
| [YOW-0015](./YOW-0015-deploy.md)            | Vercel deployment & launch     | Envs, DNS/proxy, keys, launch checklist                                         | S    |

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

- Authentication, accounts, saved homes, saved searches
- Database, admin/CMS, real listing ingestion or MLS/CRM integration
- User-submitted listings, agent dashboards, mortgage calculator
- Location autocomplete/geocoding, "search this area", drawing on the map
- Listing photo carousels/lightbox (single image + count for now)
- Property video player (the R2 pipeline supports video; no player UI in this release unless requested)
- Native apps, dark mode, additional languages beyond VI/EN
- Email marketing, chat widgets, reviews

## 11. Risks & open decisions

1. **Self-hosted tiles are an operational commitment.** PMTiles removes vendor fees, licensing limits, and watermarks, but we own the archive: extract it, host it on R2 with CORS + HTTP range requests, and refresh it as OSM changes. A stale archive means missing new roads/buildings; a server that ignores `Range` requests makes the map unusable. YOW-0010 covers extraction and dev; YOW-0014/0015 verify production hosting (`206` responses, immutable caching) and schedule refreshes. Local development needs no account because it falls back to `/tiles/da-nang.pmtiles`.
2. **FX rate drift.** A static VND→USD rate means EN prices are approximate. Add the disclaimer and a one-line place to update the rate; do not display both currencies as if exact.
3. **Vietnamese typography.** Playfair Display + Inter and the single-family fallback (Be Vietnam Pro) all publish a `vietnamese` subset. Avoid DM Serif Display, Sora, Outfit, Figtree, and Instrument Sans unless they add one — they do not cover Vietnamese today. Playfair is display-only; never set body copy in it. If a custom brand font is adopted later, verify the string `Đà Nẵng — căn hộ view biển, giá 4,2 tỷ` in the actual file before wiring it in.
4. **Fake trust numbers.** Stats such as "1,200 clients" are placeholders. They must be replaced with verifiable figures before launch (advertising/consumer-protection risk in Vietnam), and brokerage license details should appear in the footer.
5. **Stock photography.** Unsplash hotlinks are mock content only; real property photography is a launch requirement.
6. **Mock detail pages and SEO.** Detail pages should be `noindex` until real listings exist, gated by `NEXT_PUBLIC_ALLOW_INDEXING`.
7. **Search is text-only.** No address geocoding or autocomplete in this release; the `q` parameter filters titles/addresses/keywords in the browser against the statically generated dataset.
8. **Denial-of-wallet / DDoS.** On Hobby there is no overage billing, so an attack costs $0 at Vercel but can pause the project; cached HTML and R2 assets keep most of the site serving. R2 has zero egress, so its exposure is bounded to operations and storage. The real protections are edge caching, Cloudflare WAF/rate limits, and keeping only the contact endpoint dynamic.
9. **Vercel Hobby is non-commercial.** The free plan is for personal/non-commercial use. It's being accepted for now, but the upgrade trigger should be explicit: first paid marketing, sustained traffic, or any need for Vercel Firewall/Spend Management.
10. **Direct-to-Vercel bypass.** The `*.vercel.app` production alias remains publicly reachable and does not pass through Cloudflare. Vercel's own DDoS mitigation still applies, but the cache/WAF rules do not. Watch it in Vercel analytics; if it becomes a target, move static hosting to Cloudflare Pages/Workers or upgrade for firewall rules.
11. **Image optimizer abuse.** Vercel bills per image transformation, and a crawler varying URL/width can inflate it. Images are pre-generated on R2 and served through a custom loader; `/_next/image` is not used in production.
12. **Cloudflare in front is another config surface.** Full (strict) TLS, no Rocket Loader/Auto Minify, deliberate HTML cache rules, and `CF-Connecting-IP` for rate limits. Test previews and Server Actions through the proxy before launch.
13. **R2 is object storage, not a media platform.** No built-in resizing, transcoding, or adaptive streaming. Derivative generation is offline, and video stays a small, controlled set until Cloudflare Stream (or HLS) is justified.

## 12. Environment variables

| Variable                         | Used by                      | Notes                                                                                   |
| -------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`           | Metadata, sitemap, canonical | `http://localhost:3000` locally                                                         |
| `NEXT_PUBLIC_VND_PER_USD`        | Currency conversion          | Default `26000`                                                                         |
| `NEXT_PUBLIC_PMTILES_URL`        | Map                          | Versioned `.pmtiles` URL (R2 custom domain); defaults to local `/tiles/da-nang.pmtiles` |
| `NEXT_PUBLIC_MEDIA_BASE_URL`     | Images/video                 | `https://cdn.<domain>` (Unsplash only while content is mock)                            |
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
3. Keep ticket files updated: mark `Status: Done`, record the date, and note any deviation from the plan in a short "Deviations" section.
4. When a decision changes, update this overview's decision table **and** the affected ticket in the same commit.
