import * as maplibregl from "maplibre-gl";
import { Protocol } from "pmtiles";

let registered = false;

/**
 * Registers the `pmtiles://` protocol exactly once per browser session. Must
 * run before the first map constructs a PMTiles source.
 */
export function ensurePmtilesProtocol(): void {
  if (registered || typeof window === "undefined") {
    return;
  }

  maplibregl.addProtocol("pmtiles", new Protocol().tile);
  registered = true;
}
