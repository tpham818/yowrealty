import { describe, expect, it } from "vitest";

import type { ListingFilters } from "@/types/listing";

import { toListingFilters } from "./parsers";
import { parseFilters, serializeFilters, switchListingKind } from "./schema";

describe("parseFilters", () => {
  it("parses valid values and the default sort", () => {
    expect(
      parseFilters({
        q: "  bien my khe  ",
        minPrice: "2000000000",
        maxPrice: "5000000000",
        beds: "2",
        baths: "1.5",
        types: "villa,apartment",
        amenities: "pool,parking",
        views: "sea",
        minArea: "80",
        maxArea: "200",
        keywords: "sun symphony",
      }),
    ).toEqual({
      q: "bien my khe",
      minPrice: 2_000_000_000,
      maxPrice: 5_000_000_000,
      beds: 2,
      baths: 1.5,
      types: ["villa", "apartment"],
      amenities: ["pool", "parking"],
      views: ["sea"],
      minArea: 80,
      maxArea: 200,
      keywords: "sun symphony",
      sort: "recommended",
    });
  });

  it("ignores invalid values and drops empty ones", () => {
    expect(
      parseFilters({
        q: "",
        beds: "abc",
        baths: "0",
        minPrice: "-1",
        maxPrice: "1.5",
        minArea: "-20",
        types: "villa,castle,,villa",
        amenities: "spaceship",
        views: "sea,lava",
        sort: "oldest",
        unexpected: "value",
      }),
    ).toEqual({
      types: ["villa"],
      views: ["sea"],
      sort: "recommended",
    });
  });

  it("enforces bed and bath bounds", () => {
    expect(parseFilters({ beds: "0" }).beds).toBeUndefined();
    expect(parseFilters({ beds: "11" }).beds).toBeUndefined();
    expect(parseFilters({ baths: "10" }).baths).toBe(10);
    expect(parseFilters({ baths: "10.5" }).baths).toBeUndefined();
  });

  it("swaps inverted price and area ranges", () => {
    expect(
      parseFilters({
        minPrice: "5000000000",
        maxPrice: "1000000000",
        minArea: "300",
        maxArea: "100",
      }),
    ).toMatchObject({
      minPrice: 1_000_000_000,
      maxPrice: 5_000_000_000,
      minArea: 100,
      maxArea: 300,
    });
  });

  it("reads repeated query parameters", () => {
    const params = new URLSearchParams("types=villa&types=house&beds=3&beds=4");

    expect(parseFilters(params)).toMatchObject({
      types: ["villa", "house"],
      beds: 3,
    });
  });

  it("normalizes nuqs-style state", () => {
    expect(
      toListingFilters({
        minPrice: 9_000_000_000,
        maxPrice: 1_000_000_000,
        types: ["villa"],
        sort: "newest",
      }),
    ).toEqual({
      minPrice: 1_000_000_000,
      maxPrice: 9_000_000_000,
      types: ["villa"],
      sort: "newest",
    });
  });
});

describe("serializeFilters", () => {
  it("round-trips through the query string", () => {
    const filters: ListingFilters = {
      q: "my khe",
      minPrice: 2_000_000_000,
      maxPrice: 5_000_000_000,
      beds: 2,
      baths: 1.5,
      types: ["villa", "apartment"],
      amenities: ["pool"],
      views: ["sea"],
      minArea: 80,
      maxArea: 200,
      keywords: "sun symphony",
      sort: "price-asc",
    };

    const serialized = serializeFilters(filters);

    expect(serialized).toContain("types=villa%2Capartment");
    expect(parseFilters(new URLSearchParams(serialized))).toEqual(filters);
  });

  it("omits the default sort", () => {
    expect(serializeFilters({ sort: "recommended" })).toBe("");
  });
});

describe("switchListingKind", () => {
  it("preserves compatible filters and drops price", () => {
    const url = switchListingKind(
      "rent",
      {
        q: "my khe",
        minPrice: 1_000_000_000,
        maxPrice: 5_000_000_000,
        beds: 2,
        baths: 1.5,
        types: ["villa"],
        amenities: ["pool"],
        views: ["sea"],
        minArea: 80,
        maxArea: 200,
        keywords: "sun",
        hideFake: true,
        hideStale: true,
        hideUnavailableReports: true,
        sort: "newest",
      },
      "en",
    );

    const parsed = new URL(url, "https://example.com");

    expect(parsed.pathname).toBe("/en/rent");
    expect(parsed.searchParams.get("q")).toBe("my khe");
    expect(parsed.searchParams.get("beds")).toBe("2");
    expect(parsed.searchParams.get("types")).toBe("villa");
    expect(parsed.searchParams.get("amenities")).toBe("pool");
    expect(parsed.searchParams.get("views")).toBe("sea");
    expect(parsed.searchParams.get("keywords")).toBe("sun");
    expect(parsed.searchParams.get("minArea")).toBe("80");
    expect(parsed.searchParams.get("maxArea")).toBe("200");
    expect(parsed.searchParams.get("hideFake")).toBe("1");
    expect(parsed.searchParams.get("hideStale")).toBe("1");
    expect(parsed.searchParams.get("hideUnavailableReports")).toBe("1");
    expect(parsed.searchParams.get("minPrice")).toBeNull();
    expect(parsed.searchParams.get("maxPrice")).toBeNull();
  });

  it("returns the bare route when there is nothing to preserve", () => {
    expect(switchListingKind("sale", {}, "vi")).toBe("/vi/buy");
  });
});
