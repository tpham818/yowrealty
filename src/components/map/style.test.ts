import { describe, expect, it } from "vitest";

import {
  buildMapStyle,
  DEFAULT_PMTILES_URL,
  getPmtilesUrl,
  MAP_ATTRIBUTION,
  MAP_GLYPHS_URL,
  MAP_SPRITE_URL,
} from "./style";

describe("buildMapStyle", () => {
  it("points the vector source at the PMTiles archive", () => {
    const style = buildMapStyle("/tiles/da-nang.pmtiles", "vi");

    expect(style.sources.protomaps).toMatchObject({
      type: "vector",
      url: "pmtiles:///tiles/da-nang.pmtiles",
    });
  });

  it("includes a non-empty Protomaps layer list and local assets", () => {
    const style = buildMapStyle("/tiles/test.pmtiles", "vi");

    expect(style.layers?.length).toBeGreaterThan(0);
    expect(style.glyphs).toBe(MAP_GLYPHS_URL);
    expect(String(style.sprite).endsWith(MAP_SPRITE_URL)).toBe(true);
    expect(style.glyphs?.startsWith("/map-assets/")).toBe(true);
    expect(style.sprite).toMatch(/^https?:\/\//);
  });

  it("selects Vietnamese or English label fields", () => {
    const viStyle = JSON.stringify(buildMapStyle("/tiles/test.pmtiles", "vi"));
    const enStyle = JSON.stringify(buildMapStyle("/tiles/test.pmtiles", "en"));

    expect(viStyle).toContain("name:vi");
    expect(enStyle).toContain("name:en");
  });

  it("keeps required OpenStreetMap and Protomaps attribution", () => {
    const style = buildMapStyle("/tiles/test.pmtiles", "en");

    expect(
      (style.sources.protomaps as { attribution?: string }).attribution,
    ).toBe(MAP_ATTRIBUTION);
    expect(MAP_ATTRIBUTION).toContain("OpenStreetMap");
    expect(MAP_ATTRIBUTION).toContain("Protomaps");
  });
});

describe("getPmtilesUrl", () => {
  it("falls back to the local development archive with no env var", () => {
    const previous = process.env.NEXT_PUBLIC_PMTILES_URL;
    delete process.env.NEXT_PUBLIC_PMTILES_URL;

    try {
      expect(getPmtilesUrl()).toBe(DEFAULT_PMTILES_URL);
    } finally {
      if (previous === undefined) {
        delete process.env.NEXT_PUBLIC_PMTILES_URL;
      } else {
        process.env.NEXT_PUBLIC_PMTILES_URL = previous;
      }
    }
  });
});
