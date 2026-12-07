import { describe, expect, it } from "vitest";

import {
  buildGazetteer,
  findStreetCandidates,
  geocodeStreet,
  nearestDistrictId,
  type OverpassWay,
} from "./gazetteer";

const ways: OverpassWay[] = [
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
    tags: { name: "Nguyễn Văn Linh", highway: "primary" },
    geometry: [
      { lat: 16.05, lon: 108.22 },
      { lat: 16.05, lon: 108.225 },
    ],
  },
  {
    id: 3,
    tags: { name: "30/4", highway: "secondary" },
    geometry: [
      { lat: 16.04, lon: 108.21 },
      { lat: 16.04, lon: 108.212 },
    ],
  },
];

const gazetteer = buildGazetteer(ways, {
  generatedAt: "2026-12-07T00:00:00.000Z",
});

describe("buildGazetteer", () => {
  it("groups same-named ways and sums their length", () => {
    const street = gazetteer.streets.find(
      (entry) => entry.normalizedName === "nguyen van linh",
    );
    expect(street).toBeDefined();
    expect(street?.segments).toHaveLength(2);
    expect(street?.lengthM).toBeGreaterThan(500);
  });

  it("picks the nearest district for the midpoint", () => {
    expect(nearestDistrictId(16.0472, 108.2199)).toBe("hai-chau");
  });
});

describe("street matching", () => {
  it("finds a street in a post", () => {
    const matches = findStreetCandidates(
      "Cho thuê căn hộ đường Nguyễn Văn Linh, 15tr/tháng",
      gazetteer,
    );
    expect(matches.map((match) => match.name)).toContain("Nguyễn Văn Linh");
  });

  it("returns a high-confidence midpoint for one street", () => {
    const result = geocodeStreet(
      "Cho thuê căn hộ đường Nguyễn Văn Linh, 15tr/tháng",
      gazetteer,
    );
    expect(result).toMatchObject({
      street: "Nguyễn Văn Linh",
      confidence: "high",
    });
    expect(result?.lengthM).toBeGreaterThan(500);
  });

  it("marks multiple mentioned streets as low confidence", () => {
    const result = geocodeStreet(
      "Ngã tư Nguyễn Văn Linh và 30/4",
      gazetteer,
    );
    expect(result?.confidence).toBe("low");
    expect(result?.candidates.length).toBeGreaterThan(1);
  });
});
