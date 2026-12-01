# YOW-0018 — Unit-level apartment inventory

**Status:** In progress — inventory, unit pages and unit photos done; standalone unit search listings next
**Depends on:** YOW-0013, YOW-0015
**Size:** L

## Goal

Replace the floor-plan availability table with real, individual units so two
one-bedroom apartments can have different floors, prices, areas, owners and
statuses.

## Model

- `floor_plans` is removed. A floor plan is no longer a data concept; a floor
  plan *drawing* is just an uploaded listing image (or unit image later).
- `units` is one row per physical apartment:
  - `name` is required (usually the room number) and `floor` is required.
  - `beds`, `baths`, `area_m2`, `price_vnd` describe that unit.
  - `status` is `available | reserved | sold | rented | off_market`.
  - `owner_type` is `developer | individual` (staff-managed flag for now).
- `listings.units_available` is removed. Availability is derived from unit
  status everywhere, including the `listing_summary` materialized view.
- Building price/area/bed/bath ranges use **available** units. If nothing is
  available, ranges fall back to all units so a sold-out building still renders.

## Public behavior

- The building detail page keeps the pricing & availability section. The layout
  adapts to the available inventory:
  - **Sparse inventory** (≤6 units, or ≥4 floors averaging ≤2 units per floor)
    uses one paginated table with a Floor column.
  - **Dense inventory** groups units into collapsible floor sections, with
    eight floors per page, a jump-to-floor select, and per-floor limits.
- Only available units are shown in the public table.
- Each row shows the unit name, beds, baths, area and price.
- Unit-only features (balcony, windows, western-style bathroom) are separate
  from shared building amenities; the unit page shows a "Unit features" block.
- `ListingSummary.unitsAvailable` is the count of available units.
- Sold/reserved/rented rows remain visible with their status.

## Admin behavior

- The floor-plan editor is replaced by a unit editor: add/remove/reorder units,
  set room number, floor, specs, price, status and owner type.
- Publishing a building requires at least one unit.
- The audit log records unit changes under the `units` action.

## Migration

- `0006_units.sql` creates the `units` table.
- `0007_remove_floor_plans.sql` expands each existing floor plan into one unit
  per available count (sold-out plans keep one sold unit), drops `floor_plans`
  and `listings.units_available`, and recreates `listing_summary` from units.

## Unit pages

- Every unit links from the building's pricing table to
  `/[locale]/homes/[building]/units/[unitId]`.
- The page reuses the normal listing detail components (gallery, price,
  description, amenities, map, contact CTA, similar homes) with the building's
  shared data and the unit's price, area and status.
- A unit can have its own localized description; blank descriptions fall back
  to the building copy.
- Unit views are their own subset of the building's views, chosen per unit in
  the editor and rendered on the unit page instead of the building's full list.
- When a unit has its own photos, the lightbox groups them under "Unit photos"
  and the building gallery under "Building photos"; both sets are browsable in
  one viewer. The page itself shows only the main mosaic.
- The parent building is shown as a single link card, not a duplicated title
  and back link.
- URLs are included in the sitemap and prerendered with `generateStaticParams`.
- Unit ids are preserved on edit, so links stay stable.

## Unit photos

- `listing_images.unit_id` scopes a photo to one unit; building photos keep
  `unit_id = null`. Unique sort indexes are partial so each gallery has its own
  order.
- The unit page shows the unit's own photos and falls back to the building
  gallery when a unit has none.
- Staff can upload/remove unit photos in the unit editor after the unit has
  been saved (new rows need an id first).
- Unit photos use the same editor component as building photos, scoped by
  `unitId`.
- Photo ordering is drag-and-drop (with arrow-key support on the focused drag
  handle) instead of up/down buttons.

## Follow-up

- Standalone unit listings (hybrid search): a unit marked for individual sale
  or rent gets its own search card while developer inventory stays aggregated
  under the building. Schema groundwork is `owner_type`; the next step is a
  listing → unit relation and the publish flow.
- Unit-specific descriptions and a "floor plan image" category for uploaded
  media.
