import { describe, expect, it } from "vitest";

import { countModalFilters } from "./active-count";

describe("countModalFilters", () => {
  it("counts the four modal groups and ignores bar filters", () => {
    expect(
      countModalFilters({
        q: "my khe",
        minPrice: 1_000_000_000,
        beds: 2,
        types: ["villa"],
        sort: "newest",
      }),
    ).toBe(0);

    expect(
      countModalFilters({
        amenities: ["pool"],
        views: ["sea"],
        minArea: 60,
        keywords: "sun",
      }),
    ).toBe(4);

    expect(countModalFilters({ maxArea: 120 })).toBe(1);
    expect(countModalFilters({ keywords: "sun" })).toBe(1);
    expect(countModalFilters({ hideUnavailableReports: true })).toBe(1);
  });
});
