# Domain model & content rules

Background for developers working on listings, search or the dashboard. For
how these pieces are implemented, see [ARCHITECTURE.md](./ARCHITECTURE.md).

## Listings

A listing is either **for sale** or **for rent** (`ListingKind`). Rent prices
are monthly. Every listing is one of two shapes:

- **Single listing** — a house, villa, apartment, shophouse or land plot. It
  has its own price, area, beds and baths.
- **Building** — an apartment building, tower or project. It has no single
  price/area; its page aggregates **units** (floor plans and individual
  rooms).

Units are the source of truth for a building's availability and price:

- `Unit.status` is `available`, `reserved`, `sold`, `rented` or `off_market`.
- `Unit.ownerType` is `developer` or `individual`.
- Unit prices, views and features can differ from the building's.
- A building page shows ranges derived from its **available** units. When every
  unit is sold or rented, ranges fall back to all units so the building still
  renders. A building with no units is a data invariant violation.

UI code should read `getListingSummary(listing)` rather than branching on
`listingType`. It returns min/max price, area, beds and baths (plus
`unitsAvailable` for buildings), so cards, filters, sorting and map pills work
the same for both shapes.

## Money, area and dates

- Prices are **integer VND**, never floats or formatted strings. The canonical
  value is VND; English prices are a display conversion using
  `NEXT_PUBLIC_VND_PER_USD` (default 26000).
- Areas are square metres (`areaM2`).
- `listedAt` is an ISO date (`YYYY-MM-DD`). The "Mới" / "New" badge covers the
  last 14 days.
- Badges compare against the current date, read through the cached
  `getListingsNow()` helper (one hour) because Cache Components blocks raw clock
  reads during prerender. `isNewListing()` requires an explicit `now`; server
  components pass the cached value, client components receive it as a prop.
- The launch fixtures happen to be dated around **2026-11-30**, but that date is
  seed content, not a runtime reference.

## Geography

The site covers **Da Nang** and its seven districts: Hải Châu, Sơn Trà, Ngũ
Hành Sơn, Thanh Khê, Liên Chiểu, Cẩm Lệ and Hòa Vàng.

- Districts and wards are static lists in `src/lib/data/districts.ts`. District
  coordinates are representative points for map centering, not boundaries.
- District and ward names are Vietnamese proper nouns and are shown unchanged
  on both locales. Street lines are also Vietnamese-only; the English site does
  not translate addresses.
- The dashboard picks the district and ward from dropdowns, and the server
  rejects a ward that does not belong to the selected district.

## Taxonomy

Property types, amenities and views are fixed vocabularies in
`src/types/listing.ts` and `src/lib/filters/schema.ts`, with labels and grouping
in `src/lib/data/taxonomy.ts`. They stay in code rather than the database, so
adding one is a code change plus translations.

- **Property types:** house, townhouse, villa, apartment, shophouse, land.
- **Amenities** cover wellness, outdoor/family, community/work, convenience,
  parking/transport, safety, in-unit features, services and policies.
- **Views** cover sea, river, city, mountain, beachfront, riverfront, lake,
  park, garden, pool, golf, bridge, landmark, main street, walk to beach and
  walk to river.

## Filter semantics

The results URL is the only filter state; `ListingFilters` is parsed from it.

| Filter                | Semantics                                                                                    |
| --------------------- | -------------------------------------------------------------------------------------------- |
| `kind`                | exact (`sale` or `rent`)                                                                     |
| `beds`, `baths`       | **at least**; a building matches on its largest unit                                         |
| `minPrice`/`maxPrice` | range **overlap** with the listing's min/max price                                           |
| `minArea`/`maxArea`   | range **overlap** with the listing's min/max area                                            |
| `types`               | OR within the group                                                                          |
| `amenities`           | AND within the group                                                                         |
| `views`               | AND within the group                                                                         |
| `district`            | exact                                                                                        |
| `featured`            | exact                                                                                        |
| `q`                   | full-text search across titles, descriptions, addresses, district, type, amenities and views |
| `keywords`            | free-text search, same engine as `q` but a separate URL parameter                            |

Search matches Vietnamese with or without diacritics, and matches both
languages regardless of the active locale. The implementation is in
[ARCHITECTURE.md](./ARCHITECTURE.md#search-and-filtering).

## Publication lifecycle

- **Draft** — visible only in the dashboard preview.
- **Published** — visible on the public site, sitemap and search. `publishedAt`
  is set on first publish, and `listedAt` follows it.
- **Archived** — hidden everywhere; kept for history.

Public queries always filter `status = 'published'`. Drafts and archived rows
must never appear on `/homes/*`, `/buy`, `/rent`, the featured row, similar
listings or the sitemap.

`featured` controls the home-page row and recommended ordering. A listing can be
featured independently of its status, but only published featured listings are
public.

## Content rules

- Titles and descriptions are bilingual (`{ vi, en }`) and rendered from the
  active locale; the English site does not fall back to Vietnamese for listing
  copy.
- Listing photos are editorial content, not seed data. Production photos come
  from the admin uploader or the fixture importer (see [MEDIA.md](./MEDIA.md)).
- The launch fixture set in `src/lib/data/` is seed input and the
  expected-output data for parity tests. It is not a runtime source of truth.
