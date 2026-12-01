# YOW-0010 — Map, PMTiles pipeline & list synchronization

**Status:** Done — 2026-11-30
**Depends on:** YOW-0007, YOW-0009
**Blocks:** YOW-0011
**Size:** L

## Goal

A Zillow-like MapLibre map on the left of the results page, backed by a **self-hosted Protomaps PMTiles archive** (no MapTiler/Mapbox key), with price-pill markers that stay in sync with the list.

## Why PMTiles

- One `.pmtiles` file served over plain HTTP range requests; no per-map-load vendor fee, no watermark, no non-commercial clause.
- MapLibre renders it directly; Cloudflare R2 has zero egress fees, so hosting is effectively free at this scale.
- Trade-off: we own the extract, refresh, and hosting. Attribution to OpenStreetMap is mandatory (ODbL).

## Scope

**In**

- Tile pipeline: local Da Nang extract for development, Vietnam/central-Vietnam archive for production on R2, refresh procedure.
- MapLibre + `@protomaps/basemaps` style with locale-aware labels.
- Price-pill markers from `getListingSummary`.
- Hover/selection sync (marker ↔ list), popup mini-card.
- Fit bounds on filter changes.
- Mobile map sheet.
- Graceful fallback when tiles are missing.

**Out**

- MapTiler, Mapbox, Google Maps, or any hosted tile API.
- Clustering, heatmaps, drawing, radius search.
- "Search this area" / "Search as I move", Street View, 3D, satellite style toggle.
- Geocoding/address autocomplete.

## Tile pipeline

### 1. Development archive (not committed)

`scripts/fetch-tiles.sh` (idempotent; skips if the file exists):

```bash
#!/usr/bin/env bash
set -euo pipefail
BUILD_DATE="${BUILD_DATE:?set BUILD_DATE=YYYYMMDD from the Protomaps build calendar}"
OUT="public/tiles/da-nang.pmtiles"
mkdir -p "$(dirname "$OUT")"
[ -f "$OUT" ] && { echo "already present: $OUT"; exit 0; }
npx pmtiles extract "https://build.protomaps.com/${BUILD_DATE}.pmtiles" \
  --bbox="107.95,15.95,108.35,16.15" \
  --maxzoom=15 \
  "$OUT"
du -h "$OUT"
```

- `--bbox` order is `minLon,minLat,maxLon,maxLat`.
- Add `public/tiles/` to `.gitignore`; document `BUILD_DATE` in the README (build dates are published on the Protomaps downloads page — pick a recent one).
- A Da Nang bbox at z15 should be small enough for local dev; if it is large, lower `--maxzoom` to 14.
- The app works with zero env vars because the fallback URL is `/tiles/da-nang.pmtiles`.

### 2. Production archive

- Extract Vietnam (or central Vietnam + Da Nang/Hoi An) at `z0–15`. Measure the output; a country extract is typically hundreds of MB up to ~2 GB. If it is too large, narrow the bbox to the service area.
- Upload to a **public-read Cloudflare R2 bucket** behind a custom domain (e.g. `tiles.yowrealty.com`). Use the `r2.dev` URL only for previews.
- Bucket/CORS requirements:
  - Allowed methods `GET`, `HEAD`; allowed headers `Range`; allowed origins = production domain + `*.vercel.app` previews.
  - Expose `Accept-Ranges`, `Content-Range`, `Content-Length`, `ETag`.
  - `Cache-Control: public, max-age=31536000, immutable` on the archive.
- Verify range requests return `206 Partial Content` (PMTiles fetches byte ranges; a 200-only server will make the map unusable).
- Set `NEXT_PUBLIC_PMTILES_URL` to the versioned file URL, e.g. `https://tiles.yowrealty.com/vietnam-2026-11.pmtiles`.

### 3. Refresh

- OSM data changes. Re-extract monthly/quarterly, upload under a **new dated filename**, update the env var, redeploy. Never overwrite the archive in place (immutable caching would hide the change).
- Manual at first; a scheduled GitHub Action can automate it after launch (note it in YOW-0017).

## Runtime setup

```bash
npm i maplibre-gl react-map-gl pmtiles @protomaps/basemaps
```

- `src/components/map/listing-map.tsx`: client-only, imported with `next/dynamic` and `{ ssr: false }` from a thin client wrapper.
- Import `maplibre-gl/dist/maplibre-gl.css` in that wrapper.
- Register the protocol once (module-level guard, not per render):

```ts
import maplibregl from "maplibre-gl";
import { Protocol } from "pmtiles";

let registered = false;
export function ensurePmtilesProtocol() {
  if (registered) return;
  maplibregl.addProtocol("pmtiles", new Protocol().tile);
  registered = true;
}
```

- `src/components/map/style.ts`:

```ts
import { layers, namedFlavor } from "@protomaps/basemaps";

export function buildMapStyle(url: string, locale: "vi" | "en") {
  return {
    version: 8 as const,
    glyphs:
      "https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf",
    sprite: "https://protomaps.github.io/basemaps-assets/sprites/v4/light",
    sources: {
      protomaps: {
        type: "vector" as const,
        url: `pmtiles://${url}`,
        attribution: "© OpenStreetMap contributors",
      },
    },
    layers: layers("protomaps", namedFlavor("light"), { lang: locale }),
  };
}
```

- Archive URL: `process.env.NEXT_PUBLIC_PMTILES_URL ?? '/tiles/da-nang.pmtiles'`.
- **Locale-aware labels**: pass `vi` / `en` to `layers(...)`, which prefers `name:vi` / `name:en`. On language switch, call `map.setStyle(buildMapStyle(url, locale))` and preserve camera state. DOM markers survive `setStyle`; re-add any canvas layers if added later.
- **Glyph/sprite assets are self-hosted** under `/public/map-assets/` (bundled in the deployment, served through Cloudflare). Do not depend on the public Protomaps asset host at runtime. Keep the upstream license/attribution with the files. Move them to R2 later only if their size becomes a problem.
- **No API key is required anywhere.**

## Map config

- `initialViewState`: `{ longitude: 108.2022, latitude: 16.0544, zoom: 11.8 }` (Da Nang).
- `maxBounds`: `[107.9, 15.85] – [108.45, 16.25]`; `minZoom: 9.5`, `maxZoom: 18`.
- Navigation control top-right; scale control bottom-left; attribution control visible and not collapsed.
- Disable rotation and pitch for simplicity (`dragRotate={false}`).
- Do **not** set `reuseMaps`: react-map-gl then retains the Map across route unmounts, and returning to a listing via browser Back can freeze the tab. Let React remount the map.

## Markers

- Custom HTML markers, ~32px tall, `rounded-full`, white background, 1px border, `shadow`, `text-sm font-semibold`.
- Label: `formatPriceShort(minPriceVnd, locale)`; buildings use the short "from" price.
- States: default (white/ink), hovered via list or map (darker border, slight scale), selected (dark background, white text, raised z-index).
- Marker is a real `<button>` with a concise `aria-label` (title + price + mode).
- No clustering at 40 markers; note in code that clustering is required above ~150.

## List ↔ map sync

Selection lives in the results page client boundary (`selectedListingId`), not the URL.

- List card hover → highlight marker; selecting a card/marker highlights it without moving the camera. The popup clamps itself inside the map and stays attached to the marker.
- Marker click → open a Zillow-style `Popup` with a photo carousel above the price, specs and address; highlight + `scrollIntoView({ block: 'nearest' })` the matching list card. The popup has no close button and no separate details link; its details block links to the listing.
- Closing the popup (map click or `Esc`) clears selection.
- Pointer leave clears hover after a short delay; keyboard focus drives the same state.
- Respect `prefers-reduced-motion` (no animated pan/scroll).

## Fit bounds

- On filtered result changes (filters or mode; not sort, not selection), `fitBounds` with `padding: 64`, `maxZoom: 14`, `duration: 500`.
- Single result → `flyTo` at zoom 14. Zero results → keep the current view and show an empty overlay.
- Do not refit on selection.

## Mobile

- Render the map lazily only when the sheet opens (PMTiles ranges still cost bytes on mobile).
- Sheet 85dvh, header with `Bản đồ` / `Map` and close; map fills the rest.
- The floating trigger is owned by YOW-0007's layout and passes open state down.
- On close, keep the instance but pause nothing; just unmount the canvas if it causes scroll-lock issues.

## Performance

- Memoize markers; selection toggles a class/attribute rather than re-rendering the list.
- Keep the filtered array referentially stable where possible.
- Lazy-load the map chunk so home and first paint are unaffected.
- No layout shift when the map mounts (fixed slot height).
- R2 + immutable caching means repeat views hit the browser cache; PMTiles only fetches tiles for the current viewport.

## Fallback

- Missing file, 404, or network error: render a neutral gray panel with the result count and a `Thử lại` / `Retry` button; log the error once.
- `next build` and the results page must work with no tiles and no env vars.

## Attribution & licensing

- Visible `© OpenStreetMap contributors` link plus a Protomaps credit. ODbL requires attribution; do not hide the attribution control.
- Protomaps code is BSD-licensed; the tiles derive from OSM data. No per-session cap, no watermark, commercial use allowed.

## Tests

- `buildMapStyle(url, locale)` includes the PMTiles source, a non-empty layer list, the right `lang`, and the attribution string.
- `getMapBounds(listings)` handles empty, single, and multi-point inputs.
- Marker label formatting per locale/kind.
- Component test with MapLibre mocked: N markers for N listings; marker selection invokes the handler.

## Acceptance criteria

- [x] Map renders from `/tiles/da-nang.pmtiles` with no env vars at all.
- [ ] Production archive loads over `206` range requests from R2; no key, no watermark. (Operational verification belongs to YOW-0017; the app and hosting requirements are in place.)
- [x] Map labels switch between Vietnamese and English with the locale.
- [x] All filtered listings have markers; filtering updates markers without a remount.
- [x] Marker click opens a popup and highlights the card; card hover highlights the marker.
- [x] Fit bounds runs on filter changes, not on selection.
- [x] Mobile sheet loads the map lazily and closes cleanly.
- [x] Missing/blocked tiles show the fallback panel, not a crash.
- [x] Attribution visible and keyboard-accessible.
- [x] No hydration warnings; map chunk absent from the home page bundle.
- [x] Reduced-motion users get instant pans.
- [x] `pmtiles`/`public/tiles` archives are not committed to git.

## Verify

```bash
BUILD_DATE=20261129 bash scripts/fetch-tiles.sh   # recent Protomaps build
npm run dev                                       # /vi/buy with no env vars
npm run build                                     # confirm the map is dynamically split
curl -I -H "Range: bytes=0-1" https://tiles.yowrealty.com/vietnam-2026-11.pmtiles  # expect 206
```

## Notes

- Do not add a satellite/streets toggle yet; it doubles style and asset surface area.
- The popup must be dismissible with `Esc` and must not trap focus.
- If R2 is not ready when this ticket starts, development can proceed entirely on the local extract; only YOW-0017 requires the hosted archive.
- The ticket's original `npx pmtiles extract` command does not work: the npm
  `pmtiles` package has no CLI binary. `scripts/fetch-tiles.sh` uses the official
  `go-pmtiles` release instead and downloads a pinned binary on first use.
- MapLibre's worker is copied to `public/maplibre/maplibre-gl-worker.mjs`;
  Turbopack's default worker URL resolution fails under `next dev`.
- Glyphs and the light sprite are self-hosted under `public/map-assets/`
  (Latin + Vietnamese ranges, OFL license included). Run
  `scripts/fetch-map-assets.sh` to restore any missing files.
- MapLibre v6 requires an absolute sprite URL; `buildMapStyle` resolves it
  against `window.location.origin` at runtime.
- **2026-11-30 regression fix:** removed `reuseMaps` from the map wrapper.
  React-map-gl's reused Map instance survived route unmounts, and client-side
  Back to a listing stalled the tab on the main thread. Browser Back also
  restores the route tree without a usable map instance, so `ListingMapLoader`
  now remounts the map once when a path is revisited, keeping markers and
  popups interactive.
