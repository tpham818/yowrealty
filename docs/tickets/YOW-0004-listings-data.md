# YOW-0004 — Listing model & mock data

**Status:** Done
**Completed:** 2026-11-30
**Depends on:** YOW-0003
**Blocks:** YOW-0005
**Size:** M

> Superseded in part by [YOW-0018](./YOW-0018-unit-inventory.md): buildings now
> carry individual `units` instead of `floorPlans`.

## Goal

A typed, realistic set of Da Nang listings — including apartment buildings with floor plans — behind a small repository module that can later be replaced by a real API or database without touching UI code.

## Scope

**In**

- Domain types for listings, buildings, floor plans, districts, amenities, views.
- ~40 fixtures: 24 for sale, 16 for rent, with 3 apartment buildings (2 sale, 1 rent) containing 3–6 floor plans each.
- Bilingual title/description/address content.
- Curated Unsplash images (3–6 per listing) with localized alt text.
- Summary/range helper, filter predicates, repository functions.
- Data-invariant tests.

**Out**

- Any UI.
- Database, API, CMS, geocoding, image uploads.

## Types

Mirror §6 of the overview in `src/types/listing.ts`. Key points:

- `Listing` is a discriminated union on `listingType: 'single' | 'building'`.
- `single` carries `priceVnd`, `areaM2`, `beds`, `baths`.
- `building` carries `unitsAvailable` and `floorPlans[]`; it does **not** duplicate beds/baths/area/price.
- `DistrictId`, `Amenity`, `ViewId`, `PropertyType` are string literal unions.
- Prices are integers in VND (no floats). Rent prices are monthly.

## Summary helper

`src/lib/listings/summary.ts`

```ts
getListingSummary(listing): {
  minPriceVnd; maxPriceVnd;
  minAreaM2; maxAreaM2;
  minBeds; maxBeds;
  minBaths; maxBaths;
  unitsAvailable?: number;
}
```

- For `single`, min = max = the stored value.
- For `building`, derive from `floorPlans` (ignore plans with `available === 0` for `unitsAvailable`, but keep all plans for display).
- This helper is the **only** way cards, filters, sorting and map pills read numeric ranges. Do not branch on `listingType` in UI components.

## Filter predicates

`src/lib/filters/predicates.ts`, pure and unit-tested:

- `matchesKind` (sale/rent)
- `matchesPrice(range, min?, max?)` → overlap: `range.maxPriceVnd >= min && range.minPriceVnd <= max`
- `matchesBeds(range, beds?)` → `range.maxBeds >= beds`
- `matchesBaths(range, baths?)` → `range.maxBaths >= baths`
- `matchesArea(range, min?, max?)` → overlap
- `matchesTypes(listing, types[])` → OR within the set
- `matchesAmenities(listing, amenities[])` → AND across selected
- `matchesViews(listing, views[])` → AND across selected
- `matchesQuery(listing, locale, q)` → case/diacritic-insensitive match on title, street/ward/district name, description, keywords
- District, featured, and property type helpers.

Document that bed/bath filters are "at least" filters (Zillow behavior) and price/area are overlap filters.

## Repository

`src/lib/listings/repository.ts` — async signatures even though data is local:

```ts
getListings(filters: ListingFilters): Promise<Listing[]>
getListingBySlug(slug: string): Promise<Listing | null>
getFeaturedListings(limit: number): Promise<Listing[]>
getSimilarListings(listing: Listing, limit: number): Promise<Listing[]>
getDistricts(): Promise<District[]>
```

`ListingFilters` is the parsed filter object from YOW-0007/0008 (kind, q, minPrice, maxPrice, beds, baths, types, amenities, views, minArea, maxArea, keywords, sort). Sorting: `recommended` (featured first, then `listedAt` desc), `price-asc`, `price-desc`, `newest`.

## Fixtures

`src/lib/data/listings.ts` (split into `sale.ts` / `rent.ts` if large):

- Districts: Hải Châu, Sơn Trà, Ngũ Hành Sơn, Thanh Khê, Liên Chiểu, Cẩm Lệ, Hòa Vang — each with localized names and a representative coord.
- Realistic Da Nang pricing:
  - Căn hộ: 1.8–6 tỷ sale; 6–25 triệu/month rent.
  - Nhà riêng/nhà phố: 5–20 tỷ; 12–40 triệu/month.
  - Biệt thự: 12–40 tỷ; 30–100 triệu/month.
  - Shophouse: 8–25 tỷ.
  - Đất nền: 2–15 tỷ.
- Coordinates inside the Da Nang bbox: lat 15.95–16.15, lng 108.10–108.30; cluster around Sơn Trà / Ngũ Hành Sơn (beach) and Hải Châu (center).
- 6–10 flagged `featured: true` spread across types; at least 4 with strong images for the home page.
- `listedAt` spread over the last 90 days; 5–8 listings within 14 days (drives the "Mới" badge).
- 3 apartment buildings with plans, e.g.:
  - `Azura Da Nang` — 1–3 bd, 1–2 ba, 45–118 m², 12 units available.
  - `Sun Symphony Residence` — 2–4 bd, 2–3 ba, 70–160 m².
  - `Muong Thanh Ocean View` (rent) — studios to 2 bd, 28–75 m².
- Images: `src/lib/data/images.ts` centralizes Unsplash URLs (4:3, `w=1200&q=80&auto=format`), grouped by interior/exterior/pool/land. Reuse a pool of ~30 URLs; alt text is localized and descriptive.
- IDs/slugs deterministic and URL-safe, e.g. `son-tra-villa-my-khe-01`.

## Tests

`src/lib/data/listings.test.ts` + `summary.test.ts`:

- Unique `id` and `slug`; slugs match `^[a-z0-9-]+$`.
- Prices/areas/beds/baths are positive; buildings have ≥1 floor plan; `unitsAvailable` equals the sum of plan availability.
- All coords inside the bbox.
- Every listing has ≥1 image and both `title.vi` and `title.en` non-empty.
- Both kinds present; at least 2 building fixtures.
- Summary ranges are correct for a single and a building; filtering semantics (e.g. `beds=3` matches a 2–4 bed building; a max-price filter matches if any unit qualifies).

## Acceptance criteria

- [x] Types compile under strict mode with no `any`.
- [x] ~40 listings load in both locales with real-looking Da Nang addresses.
- [x] All helper and data tests pass.
- [x] `getListings` applies every filter and sort correctly (test each predicate at least once).
- [x] No component imports fixture arrays directly; they import the repository.
- [x] Image URLs are all HTTPS and centralized; swapping the pool is a one-file change.

## Verify

```bash
npm test -- listings
npm run typecheck
```

## Notes

- Keep marketing copy short; final descriptions can be edited later.
- The full listing set is serialized into the static `/buy` and `/rent` pages and filtered in the browser (YOW-0007). Keep fixtures lean, JSON-serializable (no `Date` objects or functions), and free of redundant description/media fields in the card payload.
- Do not encode prices as strings or include currency symbols in data.
- Buildings intentionally do not have their own beds/baths; that is what `getListingSummary` is for.

## Deviations

- Land listings carry `beds: 0` / `baths: 0` instead of fake positive values.
  The invariant test requires positive beds/baths for every property type except
  land, and YOW-0005 hides the bed/bath specs for land.
- The fixture counts are exact: 24 sale, 16 rent, 40 total, with three apartment
  buildings — Azura Da Nang (12 units), Sun Symphony Residence (11) and Muong
  Thanh Ocean View (rent, 12).
- Localized taxonomy labels (property type, amenity, view, kind) live in
  `src/lib/data/taxonomy.ts` and are the single source for search keywords and
  the filter UI that follows. `matchesQuery` searches the requested locale's
  title/description/address plus the other locale and both taxonomy label sets,
  so "pool" works in the VI UI and "biển" finds English-titled listings.
- `getListings(filters, locale?)` takes the locale as a second argument because
  the URL filter object has no locale field; it defaults to `vi` and is only
  used for text matching.
- `price-asc` sorts by the summary's minimum price (entry price) while
  `price-desc` sorts by the maximum price (priciest available unit). Both
  tie-break on slug for deterministic output.
- The 30-image Unsplash pool is keyed by semantic names (for example
  `villaPool`) and resolved through `listingImages(...)`; every listing has
  3–6 images and every image carries VI/EN alt text.
- Date invariants and the "recent listing" count are anchored to the fixed
  reference date 2026-11-30 rather than `Date.now()`, so the suite stays
  deterministic as time passes.
