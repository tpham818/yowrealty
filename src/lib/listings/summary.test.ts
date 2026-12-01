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

  it("derives ranges and availability from units", () => {
    const listing = findBySlug("son-tra-azura-da-nang-03");

    expect(listing.listingType).toBe("building");
    expect(getListingSummary(listing)).toEqual({
      minPriceVnd: 2_050_000_000,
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

  it("ignores sold and rented units while available stock remains", () => {
    const listing: BuildingListing = {
      id: "building-sold-unit",
      slug: "building-sold-unit",
      kind: "sale",
      listingType: "building",
      propertyType: "apartment",
      title: { vi: "Tòa nhà", en: "Building" },
      description: { vi: "Mô tả", en: "Description" },
      address: {
        street: "Đường A",
        ward: "Phường A",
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
      units: [
        {
          id: "unit-a",
          name: "A-0801",
          floor: 8,
          description: null,
          beds: 1,
          baths: 1,
          areaM2: 40,
          priceVnd: 2_000_000_000,
          status: "available",
          ownerType: "developer",
          views: [],
          features: [],
          images: [],
        },
        {
          id: "unit-b",
          name: "A-1201",
          floor: 12,
          description: null,
          beds: 3,
          baths: 2,
          areaM2: 90,
          priceVnd: 5_000_000_000,
          status: "sold",
          ownerType: "developer",
          views: [],
          features: [],
          images: [],
        },
      ],
    };

    const summary = getListingSummary(listing);

    expect(summary.minBeds).toBe(1);
    expect(summary.maxBeds).toBe(1);
    expect(summary.maxPriceVnd).toBe(2_000_000_000);
    expect(summary.unitsAvailable).toBe(1);
  });

  it("falls back to all units when nothing is available", () => {
    const listing: BuildingListing = {
      id: "building-sold-out",
      slug: "building-sold-out",
      kind: "sale",
      listingType: "building",
      propertyType: "apartment",
      title: { vi: "Tòa nhà", en: "Building" },
      description: { vi: "Mô tả", en: "Description" },
      address: {
        street: "Đường A",
        ward: "Phường A",
        district: "hai-chau",
      },
      coords: { lat: 16.05, lng: 108.2 },
      amenities: [],
      views: [],
      images: [],
      listedAt: "2026-11-01",
      units: [
        {
          id: "unit-a",
          name: "Unit A",
          floor: 1,
          description: null,
          beds: 1,
          baths: 1,
          areaM2: 40,
          priceVnd: 2_000_000_000,
          status: "sold",
          ownerType: "developer",
          views: [],
          features: [],
          images: [],
        },
        {
          id: "unit-b",
          name: "Unit B",
          floor: 2,
          description: null,
          beds: 3,
          baths: 2,
          areaM2: 90,
          priceVnd: 5_000_000_000,
          status: "sold",
          ownerType: "developer",
          views: [],
          features: [],
          images: [],
        },
      ],
    };

    const summary = getListingSummary(listing);

    expect(summary.minBeds).toBe(1);
    expect(summary.maxBeds).toBe(3);
    expect(summary.maxPriceVnd).toBe(5_000_000_000);
    expect(summary.unitsAvailable).toBe(0);
  });

  it("throws when a building has no units", () => {
    const listing: BuildingListing = {
      id: "building-empty",
      slug: "building-empty",
      kind: "rent",
      listingType: "building",
      propertyType: "apartment",
      title: { vi: "Tòa nhà", en: "Building" },
      description: { vi: "Mô tả", en: "Description" },
      address: {
        street: "Đường A",
        ward: "Phường A",
        district: "hai-chau",
      },
      coords: { lat: 16.05, lng: 108.2 },
      amenities: [],
      views: [],
      images: [],
      listedAt: "2026-11-01",
      units: [],
    };

    expect(() => getListingSummary(listing)).toThrow(/no units/);
  });

  it("reports the same ranges for singles and buildings through one shape", () => {
    const single = findBySlug("hai-chau-house-nguyen-van-linh-05");

    expect(single.listingType).toBe("single");
    expect(getListingSummary(single).minBeds).toBe(4);
  });
});
