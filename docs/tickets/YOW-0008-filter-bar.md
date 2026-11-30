# YOW-0008 — Quick filters

**Status:** Done — 2026-11-30
**Depends on:** YOW-0007
**Blocks:** YOW-0009
**Size:** L

## Goal

The Zillow-style filter bar under the header: search, listing type, price, beds & baths, property type, and the trigger for the all-filters modal — all writing to the URL.

## Scope

**In**

- `FilterBar` (sticky) and five controls + "All filters" trigger.
- Debounced free-text search.
- Price popover with min/max selects (no histogram, no result count).
- Beds & baths popover with two pill columns.
- Property type multi-select popover.
- Active-state styling and an active-filter count badge.
- Horizontal scrolling on small screens.

**Out**

- District/neighborhood filter (not requested).
- Save search.
- Any filter inside the "All filters" modal (YOW-0009).
- Histogram or per-option result counts.

## Components

```
src/components/filters/filter-bar.tsx
  ├─ search-input.tsx
  ├─ listing-kind-select.tsx
  ├─ price-filter.tsx
  ├─ beds-baths-filter.tsx
  ├─ property-type-filter.tsx
  └─ all-filters-trigger.tsx
```

All controls are client components. They read and write the URL with `nuqs` — no server navigation, no RSC fetch, no `router.replace`:

```ts
const [filters, setFilters] = useQueryStates(filterParsers, {
  history: "replace",
  scroll: false,
});
```

- Filtering happens locally against the listings already on the page (YOW-0007).
- Clearing a filter sets its key to `null` so it disappears from the URL.
- Use `useDeferredValue` only if a filter interaction exceeds ~50ms; never fetch.
- Changing listing type is the exception: it navigates to `/buy` or `/rent` (a different static route) and resets price.
- Never use `router.push` or `router.replace` for filter changes; that reintroduces server round trips.

## Control specs

1. **Search input** (`q`)
   - Search icon, placeholder `Thành phố, khu vực, từ khóa` / `City, neighborhood, keyword`.
   - Debounce 300ms; keep local input state in sync with URL changes (back/forward).
   - Clearing (`X` button) removes `q` immediately.
   - Submits on Enter, same as debounce.
2. **Listing type** (`kind`)
   - `Select` with `For sale` / `For rent` (`Mua bán` / `Cho thuê`), no "Sold".
   - Value derived from the route; changing it calls `switchListingKind` (YOW-0007) and resets price.
3. **Price** (`minPrice`, `maxPrice`)
   - `Popover` with a `Min` and `Max` `Select` side by side, plus `Áp dụng` / `Apply` and `Xóa` / `Clear`.
   - Options from `getPriceOptions(kind, locale)` (VND boundaries, localized labels); Max options filtered to values greater than Min.
   - No histogram, no count. One-line note in EN: `Prices converted at {rate} ₫/$`.
   - Button label reflects state: `Giá` / `Giá: 2 – 5 tỷ` / `Price: $76K – $190K`.
4. **Beds & baths** (`beds`, `baths`)
   - One `Popover`, two columns: `Phòng ngủ` / `Beds` and `Phòng tắm` / `Baths`.
   - Pills: Any, 1+, 2+, 3+, 4+, 5+ (beds); Any, 1+, 1.5+, 2+, 3+, 4+ (baths).
   - Single selection per column. `Any` clears. Apply on click (no Apply button), closing the popover.
   - Label: `PN & PT` / `Beds & baths`; compressed when active (e.g. `2+ PN, 1+ PT`).
5. **Property type** (`types`)
   - `Popover` with checkboxes (OR within the set): Nhà riêng, Nhà phố, Căn hộ, Biệt thự, Shophouse, Đất nền.
   - `Apply` / `Clear`; trigger shows `Loại BĐS` or `Loại BĐS (2)`.
6. **All filters**
   - Button with `SlidersHorizontal` icon + `Bộ lọc khác` / `All filters`.
   - Shows a small count badge for active modal-only filters (amenities, views, area, keywords). Opens YOW-0009's dialog.

## Layout & styling

- Sticky under the header (`top: var(--header-h)`), white, `border-b`, `z-30`.
- `--filterbar-h` set from the measured height (or a fixed 64px) for the map/list height calc.
- Desktop: controls in a row with `gap-2`, left-aligned; search input flexible (`min-w-[220px] max-w-[360px]`).
- Mobile: single row with `overflow-x-auto`, `whitespace-nowrap`, hidden scrollbar; controls never wrap; the "All filters" button is last.
- Buttons: 1px border, `rounded-full`, `h-10`, hover `bg-muted`; active filters get a dark border/background and `aria-expanded`.
- Clear-on-hover `X` inside the trigger where Zillow shows one (search, price) — with an accessible label.

## Active-count logic

Count **groups** with any value (types → 1, amenities → 1, views → 1, area → 1 if either bound, keywords → 1). Exclude `q`, `kind`, `sort`. Price/beds/baths are visible in the bar and do not add to the modal badge.

## Tests

- `getPriceOptions` returns sorted, correctly labeled options for both kinds and locales.
- Max options exclude values ≤ Min.
- `switchListingKind` preserves compatible filters and drops price.
- Serialization round-trips: filters → query string → parsed filters is stable.
- Debounce test: typing updates `q` once after 300ms (fake timers).
- `PriceFilter` reflects min/max state in its trigger label.

## Acceptance criteria

- [x] Every control changes results instantly on the statically rendered page and updates the URL.
- [x] Back/forward restores filter UI and results correctly.
- [x] Filter changes make no document/RSC requests and do not invoke a Vercel function.
- [x] No full page reload; scroll position is preserved.
- [x] Active styling and labels reflect the URL after hydration, with no hydration warnings.
- [x] Mobile bar scrolls horizontally with no page-level horizontal overflow.
- [x] Keyboard: each popover opens with Enter/Space, traps focus sensibly, `Esc` closes, focus returns to the trigger.
- [x] Changing listing type keeps compatible filters and clears price.
- [x] All strings localized; no hardcoded copy.
- [x] Unit tests pass.

## Verify

```bash
npm test -- filters
npm run dev
# /vi/buy → set 2+ beds, price 2–5 tỷ, type Căn hộ → copy URL → reload
# /en/rent → price in USD labels, verify filtering matches VND boundaries
```

## Notes

- Price values in the URL are always VND integers, regardless of display currency.
- Keep the popovers narrow (Zillow-like); do not turn them into full panels.
- Do not add a "For sale / Sold" option; only two modes exist.

## Deviations

- The "All filters" trigger and dialog shell are in place, but the body is a localized placeholder until YOW-0009 adds the amenities, views, size and keywords sections.
- `--filterbar-h` is a fixed `4rem`, matching the bar's `h-16`; a measured height can replace it later if the bar becomes variable.
- Filtering uses a second `nuqs` hook in the bar alongside the results explorer. nuqs broadcasts updates per URL key, so both stay in sync without a shared React state owner.
- Fixed `formatUsdShort` for values between $1,000 and $1M: it previously rendered `$1,154` as `$1.2M`. Rent price options now read `$1.2K` correctly.
- Verified in the browser: search debounces to `?q=`, beds/baths and property type update instantly with no page navigation, price max options exclude values at/below the minimum, `Giá: 2 – 5 tỷ` renders, and switching to `/vi/rent` keeps filters and drops price.
