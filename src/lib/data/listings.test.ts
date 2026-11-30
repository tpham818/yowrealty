import { describe, expect, it } from "vitest";

import { getListingSummary } from "@/lib/listings/summary";
import type { ListingKind, PropertyType } from "@/types/listing";

import { DISTRICTS } from "./districts";
import { IMAGES } from "./images";
import { ALL_LISTINGS } from "./listings";
import { RENT_LISTINGS } from "./rent";
import { SALE_LISTINGS } from "./sale";

const DAY_MS = 86_400_000;
const REFERENCE_DATE = new Date("2026-11-30T00:00:00Z");

const BBOX = { minLat: 15.95, maxLat: 16.15, minLng: 108.1, maxLng: 108.3 };

const PRICE_RANGES: Partial<
  Record<`${ListingKind}:${PropertyType}`, [number, number]>
> = {
  "sale:apartment": [1_800_000_000, 6_000_000_000],
  "sale:house": [5_000_000_000, 20_000_000_000],
  "sale:townhouse": [5_000_000_000, 20_000_000_000],
  "sale:villa": [12_000_000_000, 40_000_000_000],
  "sale:shophouse": [8_000_000_000, 25_000_000_000],
  "sale:land": [2_000_000_000, 15_000_000_000],
  "rent:apartment": [6_000_000, 25_000_000],
  "rent:house": [12_000_000, 40_000_000],
  "rent:townhouse": [12_000_000, 40_000_000],
  "rent:villa": [30_000_000, 100_000_000],
  "rent:shophouse": [12_000_000, 40_000_000],
};

function daysSinceListing(iso: string): number {
  return (
    (REFERENCE_DATE.getTime() - new Date(`${iso}T00:00:00Z`).getTime()) / DAY_MS
  );
}

describe("listing fixtures", () => {
  it("contains 24 sale and 16 rent listings", () => {
    expect(SALE_LISTINGS).toHaveLength(24);
    expect(RENT_LISTINGS).toHaveLength(16);
    expect(ALL_LISTINGS).toHaveLength(40);
  });

  it("has unique ids and slugs in URL-safe form", () => {
    const ids = ALL_LISTINGS.map((listing) => listing.id);
    const slugs = ALL_LISTINGS.map((listing) => listing.slug);

    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(slugs).size).toBe(slugs.length);

    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z0-9-]+$/);
    }
  });

  it("has bilingual copy for every listing", () => {
    for (const listing of ALL_LISTINGS) {
      expect(listing.title.vi.trim()).not.toBe("");
      expect(listing.title.en.trim()).not.toBe("");
      expect(listing.description.vi.trim()).not.toBe("");
      expect(listing.description.en.trim()).not.toBe("");
      expect(listing.address.street.vi.trim()).not.toBe("");
      expect(listing.address.street.en.trim()).not.toBe("");
      expect(listing.address.ward.vi.trim()).not.toBe("");
      expect(listing.address.ward.en.trim()).not.toBe("");
    }
  });

  it("uses known districts", () => {
    const ids = new Set(DISTRICTS.map((district) => district.id));

    for (const listing of ALL_LISTINGS) {
      expect(ids.has(listing.address.district)).toBe(true);
    }
  });

  it("keeps coords inside the Da Nang bbox", () => {
    for (const listing of ALL_LISTINGS) {
      expect(listing.coords.lat).toBeGreaterThanOrEqual(BBOX.minLat);
      expect(listing.coords.lat).toBeLessThanOrEqual(BBOX.maxLat);
      expect(listing.coords.lng).toBeGreaterThanOrEqual(BBOX.minLng);
      expect(listing.coords.lng).toBeLessThanOrEqual(BBOX.maxLng);
    }
  });

  it("has positive numbers and realistic Da Nang prices", () => {
    for (const listing of ALL_LISTINGS) {
      const summary = getListingSummary(listing);
      const rangeKey = `${listing.kind}:${listing.propertyType}` as const;
      const priceRange = PRICE_RANGES[rangeKey];
      const isLand = listing.propertyType === "land";

      expect(priceRange, `missing price range for ${rangeKey}`).toBeDefined();

      if (!priceRange) {
        continue;
      }

      const [min, max] = priceRange;

      expect(summary.minPriceVnd).toBeGreaterThan(0);
      expect(summary.minAreaM2).toBeGreaterThan(0);
      // Land has no bedrooms or bathrooms; other homes must be positive.
      expect(summary.minBeds).toBeGreaterThanOrEqual(isLand ? 0 : 1);
      expect(summary.minBaths).toBeGreaterThanOrEqual(isLand ? 0 : 1);
      expect(summary.minPriceVnd).toBeGreaterThanOrEqual(min);
      expect(summary.maxPriceVnd).toBeLessThanOrEqual(max);
    }
  });

  it("includes at least two apartment buildings with 3–6 plans", () => {
    const buildings = ALL_LISTINGS.filter(
      (listing) => listing.listingType === "building",
    );

    expect(buildings.length).toBeGreaterThanOrEqual(2);

    for (const building of buildings) {
      expect(building.floorPlans.length).toBeGreaterThanOrEqual(3);
      expect(building.floorPlans.length).toBeLessThanOrEqual(6);
    }
  });

  it("ties unitsAvailable to the sum of plan availability", () => {
    for (const listing of ALL_LISTINGS) {
      if (listing.listingType !== "building") {
        continue;
      }

      const planIds = listing.floorPlans.map((plan) => plan.id);
      const available = listing.floorPlans.reduce(
        (total, plan) => total + plan.available,
        0,
      );

      expect(new Set(planIds).size).toBe(planIds.length);
      expect(listing.unitsAvailable).toBe(available);
      expect(listing.unitsAvailable).toBeGreaterThan(0);

      for (const plan of listing.floorPlans) {
        expect(plan.beds).toBeGreaterThan(0);
        expect(plan.baths).toBeGreaterThan(0);
        expect(plan.areaM2).toBeGreaterThan(0);
        expect(plan.priceVnd).toBeGreaterThan(0);
        expect(plan.available).toBeGreaterThanOrEqual(0);
        expect(plan.name.vi.trim()).not.toBe("");
        expect(plan.name.en.trim()).not.toBe("");
      }
    }
  });

  it("has 3–6 HTTPS images with localized alt text", () => {
    for (const listing of ALL_LISTINGS) {
      expect(listing.images.length).toBeGreaterThanOrEqual(3);
      expect(listing.images.length).toBeLessThanOrEqual(6);

      for (const image of listing.images) {
        expect(image.url.startsWith("https://")).toBe(true);
        expect(image.alt.vi.trim()).not.toBe("");
        expect(image.alt.en.trim()).not.toBe("");
      }
    }
  });

  it("has an HTTPS image pool with descriptive localized alt text", () => {
    const images = Object.values(IMAGES);

    expect(images.length).toBeGreaterThanOrEqual(30);

    for (const image of images) {
      expect(image.url.startsWith("https://images.unsplash.com/")).toBe(true);
      expect(image.url).toContain("w=1200");
      expect(image.url).toContain("auto=format");
      expect(image.alt.vi.trim()).not.toBe("");
      expect(image.alt.en.trim()).not.toBe("");
    }
  });

  it("spreads listings over the last 90 days with 5–8 recent", () => {
    const recent = ALL_LISTINGS.filter(
      (listing) => daysSinceListing(listing.listedAt) <= 14,
    );

    for (const listing of ALL_LISTINGS) {
      expect(listing.listedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(daysSinceListing(listing.listedAt)).toBeGreaterThanOrEqual(0);
      expect(daysSinceListing(listing.listedAt)).toBeLessThanOrEqual(90);
    }

    expect(recent.length).toBeGreaterThanOrEqual(5);
    expect(recent.length).toBeLessThanOrEqual(8);
  });

  it("flags 6–10 featured listings across kinds", () => {
    const featured = ALL_LISTINGS.filter((listing) => listing.featured);

    expect(featured.length).toBeGreaterThanOrEqual(6);
    expect(featured.length).toBeLessThanOrEqual(10);
    expect(featured.some((listing) => listing.kind === "sale")).toBe(true);
    expect(featured.some((listing) => listing.kind === "rent")).toBe(true);
  });

  it("is JSON-serializable without loss", () => {
    expect(JSON.parse(JSON.stringify(ALL_LISTINGS))).toEqual(ALL_LISTINGS);
  });
});
