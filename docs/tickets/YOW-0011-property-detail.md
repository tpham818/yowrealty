# YOW-0011 — Property detail stub (including apartments)

**Status:** Done — 2026-11-30
**Depends on:** YOW-0010
**Blocks:** YOW-0012
**Size:** L

> Updated by [YOW-0018](./YOW-0018-unit-inventory.md): the pricing &
> availability table now lists individual units instead of floor plans.

## Goal

A complete-but-simple detail page reachable from every card and marker, with correct Zillow-style handling of apartment buildings and their units.

## Scope

**In**

- `/[locale]/homes/[slug]` server-rendered page with `notFound()` for unknown slugs.
- Zillow-style photo mosaic with a full-screen photo viewer (listing info + contact actions beside the photo).
- Price, address, title, specs, description, amenities, views.
- Map preview (read-only, non-interactive or with limited interaction).
- Contact CTA card + mobile sticky CTA bar.
- Pricing & availability table for buildings.
- "Similar homes" row.
- Metadata + JSON-LD.
- Results-page map camera and scroll restoration when returning from a listing.

**Out**

- Full production detail design (this is intentionally a stub-quality but complete page).
- Extra photo-viewer chrome (save/share/hide), virtual tours, mortgage calculator, price history, schedule-tour flows, favorites.
- Real agent profiles (a single contact point is fine).

## Page structure

```
Header
Breadcrumb: Mua nhà / Ngũ Hành Sơn / [title]
Gallery mosaic (cover + supporting photos + See all photos)
┌──────────────────────────────────────────┬───────────────┐
│ Title, address                            │  Contact card │
│ Price, listed date                        │  (sticky lg)  │
│ 4 PN · 3 PT · 220 m² · Biệt thự           │  Agent name   │
│ Description                               │  Phone/email  │
│ Amenities / Views chips                   │  CTA button   │
│ Pricing & availability (buildings only)   │  → /contact?listing=slug
│ Map preview                               │               │
│ Similar homes                             │               │
└──────────────────────────────────────────┴───────────────┘
Footer
```

### Gallery

- Zillow-style mosaic: one large cover photo (aspect 16:9 on mobile) and up to four supporting photos; `next/image` via the shared `RemoteImage` wrapper, `priority` on the cover.
- No image count badge over the photo.
- Clicking any photo opens the full-screen viewer at that photo.
- `See all {count} photos` opens the viewer from the first photo; the viewer shows every photo, previous/next controls, thumbnails, listing summary and contact actions (right side on desktop, stacked on mobile).
- `Back to listing` and `Esc` close the viewer.

### Header block

- `Mới` badge when the listing is recent.
- H1 title; address line; district/ward.
- Price: full price for single; for buildings `Từ {minPrice} – {maxPrice}` plus `{unitsAvailable} căn còn trống`.
- Specs: for buildings show ranges (`1–3 PN · 1–2 PT · 45–118 m²`); for land show area only.
- Property type label.

### Description & features

- 2–4 paragraph description from the fixture, localized.
- Amenities and Views as outlined chips with icons; hidden sections if empty.

### Pricing & availability (buildings only)

Shown before the map preview. Table/cards:

```
Căn hộ        PN   PT   Diện tích   Giá từ        Còn trống
Studio 1A     1    1    45 m²       2,8 tỷ        3
2PN 2B        2    2    78 m²       4,1 tỷ        5
3PN 3C        3    2    118 m²      6,2 tỷ        4
```

- EN: sqft + USD.
- "Còn trống" shows a green dot; `0` shows `Hết` / `Sold out` in muted text.
- Rows are not links (units are not separate listings in this release).
- Note in UI: `Giá và tình trạng có thể thay đổi` / `Pricing and availability subject to change`.

### Map preview

- Reuse the map component in a `readOnly` variant: no marker clicks, no popup, interaction enabled only for zoom/pan, height 320px.
- Dynamically imported; shows a single marker at the listing location.

### Contact CTA

- Card with business name/logo, phone, email, hours, and a primary `Liên hệ` / `Contact` button linking to `/[locale]/contact?listing={slug}`.
- Mobile: fixed bottom bar with price + `Liên hệ` button; hide on `lg+`. Ensure it does not cover footer content (add bottom padding).

### Similar homes

- `getSimilarListings(listing, 3)`: same district, same kind, same property type preferred, exclude self.
- Render `ListingCard variant="grid"` in a 3-up row (1 on mobile).

## Metadata & structured data

- `generateMetadata`: title `${listing.title} | YOW Realty`, description from the fixture (truncated), canonical, hreflang, OG image = first listing image.
- JSON-LD: `@type: Residence` (or `ApartmentComplex` for buildings) with `address`, `offers` (price, priceCurrency VND), `numberOfRooms`, `floorSize`; include `unitCode`/`numberOfAvailableAccommodationUnits` where sensible.
- `robots: noindex` when `NEXT_PUBLIC_ALLOW_INDEXING !== 'true'`.
- BreadcrumbList JSON-LD.

## Acceptance criteria

- [x] Every listing slug renders; unknown slug returns the localized 404.
- [x] Gallery mosaic opens the full-screen viewer; alt text and viewer controls are localized.
- [x] Buildings show ranges, `Từ` price, units available, and a pricing & availability table.
- [x] Single homes show exact price/specs; land hides beds/baths.
- [x] Contact CTA carries the listing slug to the contact page.
- [x] Similar homes exclude the current listing and handle fewer than 3 results.
- [x] Map preview loads lazily and does not break when no tile key exists.
- [x] Returning from a listing restores the results map camera and list/window scroll position.
- [x] Metadata, canonical, hreflang, and JSON-LD validate (Rich Results test or equivalent).
- [x] Both locales render with no untranslated strings.
- [x] Detail page is server-rendered (view-source contains the body copy).

## Verify

```bash
npm run dev
# /vi/homes/<single>, /vi/homes/<building>, /vi/homes/<land>, unknown slug
# /en equivalents; view-source for meta
# open a photo and "See all photos"; verify back-to-listing and contact actions
# /vi/buy: move the map and scroll the list, open a listing, then go back
npm run build
```

## Notes

- This page is the bridge to the next phase (real property screens, storage). Keep the data access through the repository so a DB swap does not touch this page.
- Do not build unit-level URLs yet; pricing & availability is display-only.

## Deviations

- The map preview is the same `ListingMap` in a `readOnly` variant (static marker, no popup, no marker click handlers) rather than a separate map component.
- The gallery is a Zillow-style mosaic, not a carousel. Any photo or `See all photos` opens a full-screen viewer with the listing summary and contact actions; the image-count badge was removed in the 2026-11-30 revision.
- Pricing & availability prices use the compact formatter (`2,8 tỷ` / `$108K`) to keep the six-column table readable; the header price uses the full formatter.
- `/contact` itself is delivered by YOW-0012. This page links to it with the listing slug and does not implement a placeholder contact route.
- All fixture slugs are prerendered with `generateStaticParams`; unknown slugs render the localized `not-found` with a 404 response.
- The 2026-11-30 revision puts pricing & availability before the map preview and renames the section from "Floor plans".
- Visible sale/rent mode badges were removed from the detail header, photo viewer and mobile contact bar.
- Results browsing state is stored in `sessionStorage`: map camera per listing kind, list scroll per filter state on desktop, and window scroll per filter state on mobile. The URL remains the only filter state.
