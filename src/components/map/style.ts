import { layers, namedFlavor } from "@protomaps/basemaps";
import type { StyleSpecification } from "maplibre-gl";

import type { Locale } from "@/i18n/routing";

/** Local development archive. Not committed; see scripts/fetch-tiles.sh. */
export const DEFAULT_PMTILES_URL = "/tiles/da-nang.pmtiles";

/** Glyphs and sprites are bundled from public/map-assets, never remote. */
export const MAP_ASSETS_BASE = "/map-assets";
export const MAP_GLYPHS_URL = `${MAP_ASSETS_BASE}/fonts/{fontstack}/{range}.pbf`;
export const MAP_SPRITE_URL = `${MAP_ASSETS_BASE}/sprites/v4/light`;

/** ODbL requires visible attribution; Protomaps receives a credit too. */
export const MAP_ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors · <a href="https://protomaps.com" target="_blank" rel="noreferrer">Protomaps</a>';

/**
 * MapLibre v6 requires an absolute sprite URL (it calls `new URL()` without a
 * base). Glyphs tolerate relative paths, so only the sprite is resolved here.
 */
function resolveSpriteUrl(): string {
  if (typeof window === "undefined") {
    return MAP_SPRITE_URL;
  }

  return new URL(MAP_SPRITE_URL, window.location.origin).toString();
}

/**
 * Versioned PMTiles URL. The fallback keeps local development and builds
 * working with no environment variables at all.
 */
export function getPmtilesUrl(): string {
  return process.env.NEXT_PUBLIC_PMTILES_URL?.trim() || DEFAULT_PMTILES_URL;
}

/**
 * Protomaps basemap style for one archive and locale. Passing `vi` / `en` to
 * `layers` makes labels prefer `name:vi` / `name:en`.
 */
export function buildMapStyle(url: string, locale: Locale): StyleSpecification {
  return {
    version: 8,
    glyphs: MAP_GLYPHS_URL,
    sprite: resolveSpriteUrl(),
    sources: {
      protomaps: {
        type: "vector",
        url: `pmtiles://${url}`,
        attribution: MAP_ATTRIBUTION,
      },
    },
    layers: layers("protomaps", namedFlavor("light"), { lang: locale }),
  };
}
