# YOW-0009 — All-filters modal

**Status:** Done — 2026-11-30
**Depends on:** YOW-0008
**Blocks:** YOW-0010
**Size:** M

## Goal

The "All filters" dialog with exactly the sections requested: Amenities, Views, Size, and Keywords — and explicitly none of Zillow's other sections.

## Scope

**In**

- shadcn `Dialog` with draft state, Apply, Clear all, close/discard.
- Amenities: 7 checkboxes.
- Views: 4 checkboxes.
- Property details → Size: min/max inputs with locale units.
- Keywords: single text input at the bottom.
- Mobile full-height presentation, focus trap, Esc-to-close.
- Tests for unit conversion and apply/clear behavior.

**Out (explicitly)**

- Location / commute / travel time.
- Lot size, year built, basement, days on market, listing status, tours, 3D, price history, payment, pets.
- Result counts or histograms anywhere.

## Structure

```
All filters                         [X]
────────────────────────────────────────
Amenities
[ ] Hồ bơi        [ ] Gym          [ ] Thang máy
[ ] Chỗ đậu xe    [ ] Nội thất     [ ] Ban công
[ ] An ninh 24/7

Views
[ ] Biển   [ ] Sông   [ ] Thành phố   [ ] Núi

Property details
Size        [ min ] – [ max ]  m² / sqft

Keywords
[ ______________________________ ]

────────────────────────────────────────
[Clear all]                  [Apply]
```

- Dialog: `max-w-[560px]`, max-height `85dvh`, header sticky, footer sticky, content scrolls.
- Below `md`, render as a full-screen panel (Zillow mobile behavior) with a back/close button in the header.
- Each section is a `<fieldset>` with a `<legend>` (visually styled heading), so screen readers get grouping.
- Checkboxes are large tap targets; the whole label row is clickable.

## Data mapping

| UI        | URL keys             | Type                      |
| --------- | -------------------- | ------------------------- |
| Amenities | `amenities`          | comma-separated `Amenity` |
| Views     | `views`              | comma-separated `ViewId`  |
| Size      | `minArea`, `maxArea` | canonical **m²** integers |
| Keywords  | `keywords`           | trimmed string ≤120       |

Amenity/view labels live in messages keyed by enum value (e.g. `filters.amenities.pool`), so URLs stay language-independent.

## Size & units

- Canonical storage is m². In VI the inputs show `m²`; in EN they show `sqft`.
- EN: user types sqft; on Apply convert with `parseAreaToM2(value, 'en')` and round to the nearest integer m²; when reopening, convert back for display. Accept the 1-unit rounding drift; document it.
- Validate numeric, non-negative; swap if min > max; empty = no bound.
- Helper text under the field: e.g. `1 m² ≈ 10,76 sqft` / `1 sqft ≈ 0,09 m²`.

## Behavior

- The dialog opens with **draft state** copied from the URL. Nothing applies until `Apply`.
- `Clear all` resets only the four modal sections (does not touch price/beds/types/q). If you want a full reset, that lives on the empty state/clear-filters link.
- `Apply` merges the draft into the existing filters, closes the dialog, and writes the URL with the `nuqs` setters (replace history, no server navigation).
- Closing with `X`, `Esc`, or backdrop discards changes. If the draft differs from the URL, no confirmation prompt (keep it simple), but add a subtle "Unsaved changes" hint? **No** — skip it.
- The trigger badge counts sections with values (max 4).

## Accessibility

- Dialog has `aria-labelledby` and `aria-describedby`.
- Focus moves to the first control on open and returns to the trigger on close.
- All inputs have labels; the min/max pair uses a `fieldset` with a visually hidden legend.
- Errors are announced with `aria-live="polite"` and linked via `aria-describedby`.

## Tests

- Formatting/parsing: `parseAreaToM2(915, 'en') === 85`; round-trip is within 1 m².
- Draft isolation: toggling a checkbox does not change the URL until Apply.
- Clear all empties only the modal keys.
- Apply with min > max normalizes correctly.
- EN labels render as sqft; VI as m².

## Acceptance criteria

- [x] Modal opens from "All filters" and contains exactly the four sections above, in that order.
- [x] No Location/commute section and no lot size/year built/etc.
- [x] Amenities has the 7 Da Nang options; Views has 4.
- [x] Apply updates the URL and the result list; closing without Apply discards.
- [x] Size filter works in both units and persists correctly across reloads.
- [x] Keywords match title/address/description.
- [x] Mobile presentation is full-screen, scrolls internally, and closes cleanly.
- [x] Keyboard and screen-reader pass; focus returns to the trigger.
- [x] Tests pass.

## Verify

```bash
npm test -- all-filters
npm run dev
# /vi/buy → All filters → select Biển + Hồ bơi, size 60–120, keyword "Mỹ Khê"
# /en/rent → same in sqft; reload; reopen; verify values
# 375 / 768 / 1280
```

## Notes

- Do not add an Amenities section header with no options; the options are real and filter the fixtures.
- Keep the modal's scroll separate from the page; the results page behind it should not move.

## Deviations

- `Clear all` resets the four draft sections but does not write the URL until `Apply`; this keeps the dialog's draft semantics consistent.
- Size inputs are unitless text fields with `inputMode="decimal"`, so VI grouping/decimal separators and EN sqft both round-trip through `parseAreaToM2`. EN display rounds to whole sqft and applies to whole m²; a reopen can drift by up to 1 m² as documented.
- The dialog reuses the existing `all-filters-trigger.tsx` shell; `AllFiltersBody` owns the draft state and is remounted per open so closing always discards.
- Verified in the browser: focus starts on Hồ bơi, Apply writes `amenities=pool&views=sea&minArea=60&maxArea=120&keywords=Mỹ+Khê`, the trigger badge shows 4, Escape reopens with the URL values intact, and Clear all + Apply removes only the four modal keys.
