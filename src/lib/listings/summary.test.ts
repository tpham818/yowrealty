import { describe, expect, it } from "vitest";

import { ALL_LISTINGS } from "@/lib/data/listings";
import type { BuildingListing } from "@/types/listing";

import { getListingSummary } from "./summary";

function findBySlug(slug: string) {
  const listing = ALL_LISTINGS.find((candidate) => candidate.slug === slug);

  if (!listing) {
    throw new Error(`Missing fixture ${slug}`);
  }

  return listing;
}

describe("getListingSummary", () => {
  it("returns identical min/max for a single listing", () => {
    const listing = findBySlug("son-tra-villa-my-khe-01");

    expect(listing.listingType).toBe("single");

    expect(getListingSummary(listing)).toEqual({
      minPriceVnd: 18_500_000_000,
      maxPriceVnd: 18_500_000_000,
      minAreaM2: 220,
      maxAreaM2: 220,
      minBeds: 4,
      maxBeds: 4,
      minBaths: 3,
      maxBaths: 3,
    });
  });

  it("derives ranges and availability from floor plans", () => {
    const listing = findBySlug("son-tra-azura-da-nang-03");

    expect(listing.listingType).toBe("building");
    expect(getListingSummary(listing)).toEqual({
      minPriceVnd: 2_100_000_000,
      maxPriceVnd: 4_600_000_000,
      minAreaM2: 45,
      maxAreaM2: 100,
      minBeds: 1,
      maxBeds: 3,
      minBaths: 1,
      maxBaths: 2,
      unitsAvailable: 12,
    });
  });

  it("keeps sold-out plans in the display ranges", () => {
    const listing: BuildingListing = {
      id: "building-sold-out",
      slug: "building-sold-out",
      kind: "sale",
      listingType: "building",
      propertyType: "apartment",
      title: { vi: "Tòa nhà", en: "Building" },
      description: { vi: "Mô tả", en: "Description" },
      address: {
        street: { vi: "Đường A", en: "A Street" },
        ward: { vi: "Phường A", en: "A Ward" },
        district: "hai-chau",
      },
      coords: { lat: 16.05, lng: 108.2 },
      amenities: [],
      views: [],
      images: [
        {
          url: "https://images.unsplash.com/photo-1?w=1200",
          alt: { vi: "Ảnh", en: "Photo" },
        },
      ],
      listedAt: "2026-11-01",
      unitsAvailable: 2,
      floorPlans: [
        {
          id: "plan-a",
          name: { vi: "1 phòng ngủ", en: "1 bedroom" },
          beds: 1,
          baths: 1,
          areaM2: 40,
          priceVnd: 2_000_000_000,
          available: 2,
        },
        {
          id: "plan-b",
          name: { vi: "3 phòng ngủ", en: "3 bedrooms" },
          beds: 3,
          baths: 2,
          areaM2: 90,
          priceVnd: 5_000_000_000,
          available: 0,
        },
      ],
    };

    const summary = getListingSummary(listing);

    expect(summary.minBeds).toBe(1);
    expect(summary.maxBeds).toBe(3);
    expect(summary.maxPriceVnd).toBe(5_000_000_000);
    expect(summary.unitsAvailable).toBe(2);
  });

  it("throws when a building has no floor plans", () => {
    const listing: BuildingListing = {
      id: "building-empty",
      slug: "building-empty",
      kind: "rent",
      listingType: "building",
      propertyType: "apartment",
      title: { vi: "Tòa nhà", en: "Building" },
      description: { vi: "Mô tả", en: "Description" },
      address: {
        street: { vi: "Đường A", en: "A Street" },
        ward: { vi: "Phường A", en: "A Ward" },
        district: "hai-chau",
      },
      coords: { lat: 16.05, lng: 108.2 },
      amenities: [],
      views: [],
      images: [],
      listedAt: "2026-11-01",
      unitsAvailable: 0,
      floorPlans: [],
    };

    expect(() => getListingSummary(listing)).toThrow(/no floor plans/);
  });

  it("reports the same ranges for singles and buildings through one shape", () => {
    const single = findBySlug("hai-chau-house-nguyen-van-linh-05");

    expect(single.listingType).toBe("single");
    expect(getListingSummary(single).minBeds).toBe(4);
  });
});
