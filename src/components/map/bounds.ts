import type { Listing } from "@/types/listing";

/** `[west, south], [east, north]` — the shape MapLibre's fitBounds accepts. */
export type MapBounds = [[number, number], [number, number]];

/**
 * Bounds around every listing. Empty input returns `null`; a single listing
 * returns a zero-area box so callers can choose to fly to it instead.
 */
export function getMapBounds(
  listings: readonly Pick<Listing, "coords">[],
): MapBounds | null {
  if (listings.length === 0) {
    return null;
  }

  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;

  for (const { coords } of listings) {
    minLng = Math.min(minLng, coords.lng);
    minLat = Math.min(minLat, coords.lat);
    maxLng = Math.max(maxLng, coords.lng);
    maxLat = Math.max(maxLat, coords.lat);
  }

  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}
