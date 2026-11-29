# YOW-0005 — Listing card & shared listing primitives

**Status:** Todo
**Depends on:** YOW-0003, YOW-0004
**Blocks:** YOW-0006, YOW-0007
**Size:** M

## Goal

One reusable listing card that looks right on the home page, in the results list, and inside map popups — including Zillow-style range display for apartment buildings.

## Scope

**In**

- `ListingCard` with `variant="grid" | "list" | "compact"`.
- Price, status/mode badge, "Mới" badge, title, address, spec row, image with count pill.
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
│ image (4:3)      [1/5] [Mới]│
├─────────────────────────────┤
│ 4,2 tỷ            Đang bán  │
│ Villa 4PN mặt biển Mỹ Khê   │
│ Ngũ Hành Sơn, Đà Nẵng       │
│ 4 PN · 3 PT · 220 m²        │
└─────────────────────────────┘
```

- **Price** uses `formatPriceShort` (or full price in `list` variant at `lg+`). Rent appends `/tháng`.
- **Mode badge**: `Đang bán` / `Cho thuê` (`For sale` / `For rent`). `Mới` when `listedAt` is within 14 days.
- **Title**: 2-line clamp; address: district + city, 1 line, muted.
- **Spec row**:
  - Single home: `4 PN · 3 PT · 220 m²` (EN: `4 bd · 3 ba · 2,368 sqft`).
  - Land: `1.200 m²` only (no bed/bath icons).
  - Building: `1–3 PN · 1–2 PT · 45–118 m²` + `12 căn còn trống` (`12 units available`) as a separate muted pill/line. Use an en dash, not a hyphen.
- Building price shows `Từ 2,8 tỷ` (`From $107K`) because units vary.
- Image count pill `1/5` bottom-right; if only one image, hide it.
- No heart icon, no "Save" affordance.
- Whole card is a link to `/[locale]/homes/[slug]` with a visible focus ring. Do not nest interactive elements inside the link.

## Variants

- `grid`: vertical, used on the home page and results grid. `rounded-xl`, `border`, `shadow-card` on hover, `overflow-hidden`.
- `list`: horizontal at `md+` (image 40%, content 60%); stacks like `grid` below `md`. Used in the results panel.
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

- [ ] Card renders correctly at 375/768/1280 in both locales.
- [ ] Building ranges and units-available text are correct and use an en dash.
- [ ] Long titles clamp to 2 lines without pushing specs out of alignment.
- [ ] No layout shift as images load.
- [ ] Card is keyboard-focusable and activates with Enter.
- [ ] Skeleton matches final card height within a few pixels.
- [ ] Tests pass.

## Verify

```bash
npm test -- ListingCard
npm run dev   # temporarily render one single, one building, one land listing
```

## Notes

- Icons: use `lucide-react` (`BedDouble`, `Bath`, `Maximize`) at 16px, `aria-hidden`; the text carries meaning.
- Keep the card free of page-specific margins; spacing belongs to the parent grid.
