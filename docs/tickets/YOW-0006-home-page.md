# YOW-0006 — Home page

**Status:** Done
**Completed:** 2026-11-30
**Depends on:** YOW-0003, YOW-0005
**Blocks:** YOW-0007
**Size:** M

## Goal

The Zillow-like landing page: hero image with copy and search on the left, trust stats, featured listings, a contact call-to-action, and the shared footer.

## Scope

**In**

- `/[locale]` page composed of Hero, Stats, Featured listings, Contact CTA.
- Hero search: Buy/Rent segmented tabs + location input + submit.
- Localized copy for both languages.
- Home metadata.
- Responsive layout and image priority.

**Out**

- Real search suggestions/geocoding (submits a plain `q`).
- Testimonials, neighborhoods, agent bio (not selected).
- Any auth/account UI.

## Page structure

1. **Hero** (~`min-h-[560px]`, `lg:min-h-[680px]`)
   - Full-bleed `next/image` of a Da Nang home/coastline, `fill`, `priority`, `object-cover`. Use the shared `RemoteImage` wrapper so the R2 loader swap in YOW-0014 is contained.
   - Gradient overlay from black/60 on the left to transparent on the right (ensures text contrast ≥ 4.5:1).
   - Content constrained to the page container, left-aligned, vertically centered.
   - H1 + supporting line (localized), e.g.
     - VI: `Tìm ngôi nhà của bạn tại Đà Nẵng` / `Mua bán và cho thuê nhà ở, căn hộ, biệt thự ven biển.`
     - EN: `Find your home in Da Nang` / `Buy and rent houses, apartments, and beachfront villas.`
   - **Search card** (white, `rounded-xl`, `shadow-lg`, max width ~640px):
     - Segmented `Buy` / `Rent` tabs at the top; selecting one changes the submit target and the placeholder.
     - Input with `MapPin` icon and placeholder `Địa điểm, khu vực, từ khóa` / `City, neighborhood, keyword`.
     - Primary button `Tìm kiếm` / `Search` with a search icon.
     - Submit → `/[locale]/buy?q=...` or `/[locale]/rent?q=...`; empty query is allowed and navigates to the unfiltered page.
     - Form is a real `<form>`; Enter submits; inputs have labels (visually hidden if needed).
2. **Stats band**
   - Four items in a bordered/soft-surface section: homes sold, active listings, average days on market, client rating.
   - Sample numbers in the message catalog, clearly replaceable: e.g. `500+`, `120+`, `32`, `4,9/5`.
   - 4 columns at `lg`, 2×2 below. Numbers use `font-display`, labels `text-muted`.
   - Add an HTML comment and a `// SAMPLE DATA` note in the message file that these require verification before launch.
3. **Featured listings**
   - Header row: `Nhà nổi bật` / `Featured homes` + `Xem tất cả` link to `/buy`.
   - 4 `ListingCard variant="grid"` from `getFeaturedListings(4)`; server-rendered.
   - Grid: 1 col mobile, 2 col `sm/md`, 4 col `xl`. First 3 images `priority`.
   - If fewer than 4 featured exist, fall back to newest listings to fill the row.
4. **Contact CTA**
   - Two-column split at `lg`: image (left) + panel (right) with heading, 2–3 bullets (e.g. local expertise, verified listings, bilingual support), and a primary button `Liên hệ tư vấn` / `Talk to an agent` → `/[locale]/contact`.
   - Stacked on mobile with the image above the panel.
5. Footer from the shell.

## Metadata

- `generateMetadata` for the home route: localized title, description, canonical, `hreflang` alternates, OG title/description (image can reuse the hero).
- `<h1>` only in the hero; sections use `<h2>`.

## Acceptance criteria

- [x] Home renders in VI (default) and EN with no untranslated strings.
- [x] Hero text is readable over the image at all breakpoints (contrast check).
- [x] Buy tab → `/vi/buy?q=…`; Rent tab → `/vi/rent?q=…` (locale preserved).
- [x] Submitting an empty search still navigates.
- [x] Stats show in a 4-up row on desktop, 2×2 on mobile.
- [x] Featured section renders exactly 4 cards at `xl`, 2 at `md`, 1 on mobile, with no horizontal overflow.
- [x] CTA navigates to the contact page.
- [x] No CLS from the hero image; LCP element is the hero image and loads eagerly.
- [x] Lighthouse performance ≥ 85 locally with throttling (hero is the main risk).

## Verify

```bash
npm run dev   # /vi, /en, 375/768/1280; submit searches; keyboard tab order
npm run build
```

## Notes

- Hero image must be a placeholder now; replace with licensed photography before launch.
- Keep the stats and bullets in the message catalog, not inline JSX, so copy edits don't touch components.
- The hero search intentionally does not include a property-type or price control; that lives on the results page.

## Deviations

- Featured card images are lazy instead of `priority`. Preloading the three
  below-the-fold cards alongside the hero dropped local Lighthouse performance
  to 83; keeping only the hero preloaded restored 85–87. `ListingCard` still
  exposes the `priority` prop for above-the-fold uses.
- The hero overlay is a vertical gradient on mobile and a stronger
  `black/75 → black/45 → transparent` gradient at `sm+`, rather than a flat
  `black/60`, so white copy stays above 4.5:1 over the bright placeholder photo.
- The hero image is requested at quality 55; `next.config.ts` allowlists
  `images.qualities = [55, 75]` because Next 16 rejects unlisted values.
- Featured fallback lives in `getFeaturedOrNewestListings` (repository) and is
  covered by a unit test rather than being reimplemented in the page.
- The stats sample-data warning is a source comment plus the
  `home.stats._sampleDataNote` message key; JSON does not support `//` comments.
