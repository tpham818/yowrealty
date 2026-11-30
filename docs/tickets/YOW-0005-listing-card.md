# YOW-0005 — Listing card & shared listing primitives

**Status:** Done
**Completed:** 2026-11-30
**Depends on:** YOW-0003, YOW-0004
**Blocks:** YOW-0006, YOW-0007
**Size:** M

## Goal

One reusable listing card that looks right on the home page, in the results list, and inside map popups — including Zillow-style range display for apartment buildings.

## Scope

**In**

- `ListingCard` with `variant="grid" | "list" | "compact"`.
- Price, "Mới" badge, units-available badge over the photo, title, address, spec row, image with count pill.
- Building variant with ranges + units available.
- Land variant without beds/baths.
- `ListingCardSkeleton`.
- `SpecRow` and `RangeSpecRow` primitives.
- Tests for range rendering and locale formatting.

**Out**

- Card photo carousel (single image + count pill for now).
- Favorite/heart (no auth).
- Hover video, agent avatar, badges beyond the two listed.

## Anatomy

```
┌─────────────────────────────┐
│ image (16:9)     [1/5] [Mới]│
├─────────────────────────────┤
│ 4,2 tỷ                      │
│ Villa 4PN mặt biển Mỹ Khê   │
│ Ngũ Hành Sơn, Đà Nẵng       │
│ 4 PN · 3 PT · 220 m²        │
└─────────────────────────────┘
```

- **Price** uses `formatPriceShort` everywhere, abbreviating VND as `triệu` / `tỷ`. Rent appends `/tháng`.
- **Responsive layout** (`list` variant): vertical below `lg` with a 16:9 photo, a 40/60 image/content row from `lg` to `xl`, then vertical again above `xl` so two cards fit per row in the results panel.
- **Mode badge**: omitted — the results route already fixes the sale/rent context. `Mới` and `N căn còn trống` / `N units available` render as overlays on the photo's top-left.
- **Title**: 1-line clamp in the `list` variant so card heights stay compact and equal; 2-line clamp in `grid`. Address: district + city, 1 line, muted.
- **Spec row**:
  - Single home: `4 PN · 3 PT · 220 m²` (EN: `4 bd · 3 ba · 2,368 sqft`).
  - Land: `1.200 m²` only (no bed/bath icons).
  - Building: `1–3 PN · 1–2 PT · 45–118 m²`; the `12 căn còn trống` (`12 units available`) count is a photo badge, not a content line, so every card keeps the same height. Use an en dash, not a hyphen.
- Building price shows `Từ 2,8 tỷ` (`From $107K`) because units vary.
- Image count pill `1/5` bottom-right; if only one image, hide it.
- No heart icon, no "Save" affordance.
- Whole card is a link to `/[locale]/homes/[slug]` with a visible focus ring. Do not nest interactive elements inside the link.

## Variants

- `grid`: vertical, used on the home page and results grid. `rounded-xl`, `border`, `shadow-card` on hover, `overflow-hidden`.
- `list`: vertical with a 16:9 photo below `lg` and above `xl`; horizontal at `lg`–`xl` (image 40%, content 60%). Used in the results panel.
- `compact`: small popup card for the map; image 88×88, price + title + specs, no address.

## Images

- Render through the shared **`RemoteImage`** wrapper (`src/components/media/remote-image.tsx`), never `next/image` directly. YOW-0014 swaps the loader to R2 derivatives without touching the cards.
- `next/image` with `sizes` per variant (`(min-width:1024px) 33vw`, etc.), `object-cover`, fixed aspect ratio to prevent CLS.
- First 3 home cards get `priority`; everything else lazy.
- `alt` comes from the listing's localized image alt; decorative-only duplicates use `alt=""`.

## Skeleton

`ListingCardSkeleton` mirrors the dimensions of `list` and `grid` (image block + 3 text lines) with `animate-pulse` and `aria-hidden`. Respect `prefers-reduced-motion`.

## Tests

- `ListingCard` renders `1–3 PN` for a building and `4 PN` for a single.
- EN locale renders `sqft` and USD; VI renders `m²` and VND.
- Land listing hides bed/bath specs.
- Price prefix `Từ`/`From` appears only for buildings.
- Link `href` includes the locale prefix.

## Acceptance criteria

- [x] Card renders correctly at 375/768/1280 in both locales.
- [x] Building ranges and units-available text are correct and use an en dash.
- [x] Long titles clamp to 2 lines in grid and 1 line in the results list.
- [x] No layout shift as images load.
- [x] Card is keyboard-focusable and activates with Enter.
- [x] Skeleton matches final card height within a few pixels.
- [x] Tests pass.

## Verify

```bash
npm test -- ListingCard
npm run dev   # temporarily render one single, one building, one land listing
```

## Notes

- Icons: use `lucide-react` (`BedDouble`, `Bath`, `Maximize`) at 16px, `aria-hidden`; the text carries meaning.
- Keep the card free of page-specific margins; spacing belongs to the parent grid.

## Deviations

- Added the shared `src/components/media/remote-image.tsx` wrapper now, because
  the card cannot render Unsplash photos through `next/image` without it. It
  requires `sizes` and maps the old `priority` name to Next 16's `preload`
  prop (Next 16 deprecates `priority`). `next.config.ts` gained a narrow
  `images.remotePatterns` entry for `images.unsplash.com`; YOW-0014 replaces
  the loader with R2 derivatives.
- `formatAreaRange` (`area.ts`) and `formatRentShort` (`money.ts`) were added so
  ranges and the monthly suffix stay in the formatting layer rather than the
  components. Ranges use an en dash and collapse to one value when min = max.
- "Mới" uses the fixed fixture reference date 2026-11-30
  (`LISTING_REFERENCE_DATE`) instead of `new Date()`. Cache Components rejects
  synchronous clock reads during prerender, and the fixtures themselves are
  anchored to that date. `ListingCard` accepts an optional `now` prop for tests
  and for a future live data source.
- All card variants use the abbreviated price, including the `list` variant;
  buildings keep the short `Từ …` entry price because their units have
  different prices.
- The compact variant omits the address to stay useful at the 88×88 popup
  size. It keeps the image count and "Mới" overlays, title, price and specs.
