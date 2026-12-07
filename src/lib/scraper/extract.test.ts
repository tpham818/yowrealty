import { describe, expect, it } from "vitest";

import { extractPost } from "./extract";
import { buildGazetteer, type OverpassWay } from "./gazetteer";

const gazetteer = buildGazetteer([
  {
    id: 1,
    tags: { name: "Nguyễn Văn Linh", highway: "primary" },
    geometry: [
      { lat: 16.05, lon: 108.21 },
      { lat: 16.05, lon: 108.22 },
    ],
  },
  {
    id: 2,
    tags: { name: "30/4", highway: "secondary" },
    geometry: [
      { lat: 16.04, lon: 108.21 },
      { lat: 16.04, lon: 108.212 },
    ],
  },
] satisfies OverpassWay[]);

describe("extractPost", () => {
  it("extracts a complete short-street rental offer", () => {
    const result = extractPost(
      "Cho thuê căn hộ 2PN 50m2 đường 30/4, Hải Châu, 15tr/tháng. LH 0905 123 456",
      { defaultKind: "rent", imageCount: 4, gazetteer },
    );

    expect(result.classification.class).toBe("offer");
    expect(result.classification.listingKind).toBe("rent");
    expect(result.price?.vnd).toBe(15_000_000);
    expect(result.phone?.local).toBe("0905123456");
    expect(result.areaM2).toBe(50);
    expect(result.beds).toBe(2);
    expect(result.districtId).toBe("hai-chau");
    expect(result.street).toBe("30/4");
    expect(result.locationConfidence).toBe("high");
    expect(result.needsLocationReview).toBe(false);
    expect(result.locationReviewReason).toBeNull();
    expect(result.confidence).toBeGreaterThan(0.7);
  });

  it("flags a street longer than 500 m", () => {
    const result = extractPost(
      "Cho thuê căn hộ 2PN đường Nguyễn Văn Linh, Hải Châu, 15tr/tháng",
      { defaultKind: "rent", gazetteer },
    );

    expect(result.street).toBe("Nguyễn Văn Linh");
    expect(result.locationLengthM).toBeGreaterThan(500);
    expect(result.locationConfidence).toBe("low");
    expect(result.needsLocationReview).toBe(true);
    expect(result.locationReviewReason).toBe("long");
  });

  it("flags an unmatched street for location review", () => {
    const result = extractPost(
      "Cho thuê nhà đường Lê Lợi, Hải Châu, 20tr/tháng",
      { defaultKind: "rent", gazetteer },
    );

    expect(result.street).toBe("Lê Lợi");
    expect(result.lat).toBeNull();
    expect(result.locationConfidence).toBe("unknown");
    expect(result.needsLocationReview).toBe(true);
    expect(result.locationReviewReason).toBe("missing");
    expect(result.districtId).toBe("hai-chau");
  });

  it("keeps bilingual halves and a deterministic price", () => {
    const result = extractPost(
      "VI: Cho thuê căn hộ 2PN, 15tr/tháng\nEN: 2BR apartment for rent, $800/month",
    );

    expect(result.classification.class).toBe("offer");
    expect(result.bilingual?.vi).toContain("Cho thuê");
    expect(result.bilingual?.en).toContain("apartment");
    expect(result.price?.vnd).toBe(15_000_000);
  });
});
