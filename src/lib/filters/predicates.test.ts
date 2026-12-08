import { describe, expect, it } from "vitest";

import { ALL_LISTINGS } from "@/lib/data/listings";
import { getListingSummary } from "@/lib/listings/summary";
import type { Listing, ListingSummary } from "@/types/listing";

import {
  matchesAmenities,
  matchesArea,
  matchesBaths,
  matchesBeds,
  matchesDistrict,
  matchesFeatured,
  matchesKind,
  matchesPrice,
  matchesQuery,
  matchesTypes,
  matchesUnavailableReports,
  matchesViews,
  normalizeSearchText,
} from "./predicates";

function findBySlug(slug: string): Listing {
  const listing = ALL_LISTINGS.find((candidate) => candidate.slug === slug);

  if (!listing) {
    throw new Error(`Missing fixture ${slug}`);
  }

  return listing;
}

const villa = findBySlug("son-tra-villa-my-khe-01");
const azura = findBySlug("son-tra-azura-da-nang-03");
const plainApartment = findBySlug("hai-chau-house-nguyen-van-linh-05");

function range(overrides: Partial<ListingSummary> = {}): ListingSummary {
  return {
    minPriceVnd: 1_000_000_000,
    maxPriceVnd: 2_000_000_000,
    minAreaM2: 50,
    maxAreaM2: 100,
    minBeds: 2,
    maxBeds: 3,
    minBaths: 1,
    maxBaths: 2,
    ...overrides,
  };
}

describe("normalizeSearchText", () => {
  it("lowercases, strips diacritics and collapses whitespace", () => {
    expect(normalizeSearchText("  Đà Nẵng — Biển  Mỹ Khê ")).toBe(
      "da nang — bien my khe",
    );
  });
});

describe("matchesKind", () => {
  it("filters by sale/rent and ignores an absent kind", () => {
    expect(matchesKind(villa, "sale")).toBe(true);
    expect(matchesKind(villa, "rent")).toBe(false);
    expect(matchesKind(villa, undefined)).toBe(true);
  });
});

describe("matchesPrice", () => {
  it("uses range overlap on both boundaries", () => {
    expect(matchesPrice(range(), 1_500_000_000)).toBe(true);
    expect(matchesPrice(range(), 2_500_000_000)).toBe(false);
    expect(matchesPrice(range(), undefined, 1_200_000_000)).toBe(true);
    expect(matchesPrice(range(), undefined, 900_000_000)).toBe(false);
    expect(matchesPrice(range(), 1_200_000_000, 1_400_000_000)).toBe(true);
    expect(matchesPrice(range(), 2_100_000_000, 3_000_000_000)).toBe(false);
    expect(matchesPrice(range())).toBe(true);
  });

  it("matches a building when any plan falls inside the range", () => {
    const azuraSummary = getListingSummary(azura);

    expect(matchesPrice(azuraSummary, undefined, 2_200_000_000)).toBe(true);
    expect(matchesPrice(azuraSummary, 4_000_000_000)).toBe(true);
    expect(matchesPrice(azuraSummary, 5_000_000_000)).toBe(false);
  });
});

describe("matchesArea", () => {
  it("uses range overlap", () => {
    expect(matchesArea(range(), 90)).toBe(true);
    expect(matchesArea(range(), 110)).toBe(false);
    expect(matchesArea(range(), undefined, 60)).toBe(true);
    expect(matchesArea(range(), undefined, 40)).toBe(false);
    expect(matchesArea(range())).toBe(true);
  });
});

describe("matchesBeds and matchesBaths", () => {
  it("treats filters as at-least", () => {
    expect(matchesBeds(range({ maxBeds: 4 }), 3)).toBe(true);
    expect(matchesBeds(range({ maxBeds: 4 }), 4)).toBe(true);
    expect(matchesBeds(range({ maxBeds: 4 }), 5)).toBe(false);
    expect(matchesBeds(range(), undefined)).toBe(true);

    expect(matchesBaths(range({ maxBaths: 3 }), 3)).toBe(true);
    expect(matchesBaths(range({ maxBaths: 3 }), 4)).toBe(false);
    expect(matchesBaths(range(), undefined)).toBe(true);
  });

  it("matches a 2–4 bed building for beds=3", () => {
    const summary = getListingSummary(
      findBySlug("son-tra-sun-symphony-residence-06"),
    );

    expect(summary.minBeds).toBe(2);
    expect(summary.maxBeds).toBe(4);
    expect(matchesBeds(summary, 3)).toBe(true);
  });
});

describe("matchesTypes", () => {
  it("uses OR within the selected types", () => {
    expect(matchesTypes(villa, ["villa"])).toBe(true);
    expect(matchesTypes(villa, ["villa", "land"])).toBe(true);
    expect(matchesTypes(villa, ["land", "apartment"])).toBe(false);
    expect(matchesTypes(villa, [])).toBe(true);
    expect(matchesTypes(villa)).toBe(true);
  });
});

describe("matchesAmenities and matchesViews", () => {
  it("requires every selected amenity", () => {
    expect(matchesAmenities(villa, ["pool", "parking"])).toBe(true);
    expect(matchesAmenities(villa, ["pool", "gym"])).toBe(false);
    expect(matchesAmenities(villa, [])).toBe(true);
  });

  it("requires every selected view", () => {
    expect(matchesViews(villa, ["sea"])).toBe(true);
    expect(matchesViews(villa, ["sea", "mountain"])).toBe(false);
    expect(matchesViews(villa, [])).toBe(true);
  });
});

describe("matchesUnavailableReports", () => {
  function withReports(count: number): Listing {
    return {
      ...villa,
      trust: {
        availabilityScore: 0.8,
        daysSincePosted: 3,
        lastPostedAt: "2026-11-27T00:00:00.000Z",
        fakeness: "green",
        unavailableReports: count,
        unavailableWarning: count > 0 ? "yellow" : "none",
      },
    };
  }

  it("hides listings with verified unavailable reports", () => {
    expect(matchesUnavailableReports(withReports(0), true)).toBe(true);
    expect(matchesUnavailableReports(withReports(2), true)).toBe(false);
  });

  it("ignores the constraint when the filter is off", () => {
    expect(matchesUnavailableReports(withReports(2), false)).toBe(true);
    expect(matchesUnavailableReports(villa)).toBe(true);
  });
});

describe("matchesDistrict and matchesFeatured", () => {
  it("filters by district", () => {
    expect(matchesDistrict(villa, "son-tra")).toBe(true);
    expect(matchesDistrict(villa, "hai-chau")).toBe(false);
    expect(matchesDistrict(villa)).toBe(true);
  });

  it("filters by featured flag", () => {
    expect(matchesFeatured(villa, true)).toBe(true);
    expect(matchesFeatured(villa, false)).toBe(false);
    expect(matchesFeatured(plainApartment, true)).toBe(false);
    expect(matchesFeatured(plainApartment)).toBe(true);
  });
});

describe("matchesQuery", () => {
  it("matches case- and diacritic-insensitively", () => {
    expect(matchesQuery(villa, "vi", "bien my khe")).toBe(true);
    expect(matchesQuery(villa, "vi", "BIỂN MỸ KHÊ")).toBe(true);
    expect(matchesQuery(villa, "en", "My Khe beach")).toBe(true);
  });

  it("matches localized amenity and property-type vocabulary", () => {
    expect(matchesQuery(villa, "vi", "ho boi")).toBe(true);
    expect(matchesQuery(villa, "vi", "pool")).toBe(true);
    expect(matchesQuery(plainApartment, "vi", "nha rieng")).toBe(true);
  });

  it("requires every token", () => {
    expect(matchesQuery(villa, "vi", "villa my khe")).toBe(true);
    expect(matchesQuery(villa, "vi", "villa da lat")).toBe(false);
    expect(matchesQuery(villa, "vi", "phu quoc")).toBe(false);
  });

  it("treats an empty query as no constraint", () => {
    expect(matchesQuery(villa, "vi", "")).toBe(true);
    expect(matchesQuery(villa, "vi", "   ")).toBe(true);
    expect(matchesQuery(villa, "vi", undefined)).toBe(true);
  });
});
