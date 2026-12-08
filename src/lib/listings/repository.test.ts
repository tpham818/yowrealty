// @vitest-environment node

import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DISTRICTS } from "@/lib/data/districts";
import { ALL_LISTINGS } from "@/lib/data/listings";
import { listingImages } from "@/lib/db/schema";
import { seedDatabase } from "@/lib/db/seed";
import { createTestDatabase } from "@/lib/db/testing";

import {
  createDbListingRepository,
  type DbListingRepository,
} from "./db-repository";
import { getListingSummary } from "./summary";

/**
 * Public listing behaviour against a real Postgres engine.
 *
 * PGlite runs the production migrations and the seed runs the same conversion
 * as `npm run db:seed`, so these assertions exercise the SQL the site uses
 * without needing a database server.
 */
let client: Awaited<ReturnType<typeof createTestDatabase>>["client"];
let db: Awaited<ReturnType<typeof createTestDatabase>>["db"];
let repo: DbListingRepository;

beforeAll(async () => {
  const testDatabase = await createTestDatabase();

  client = testDatabase.client;
  db = testDatabase.db;
  repo = createDbListingRepository(testDatabase.db);
  await seedDatabase(testDatabase.db, { reset: true });
});

afterAll(async () => {
  await client.close();
});

describe("getListings", () => {
  it("returns every listing by default", async () => {
    await expect(repo.getListings()).resolves.toHaveLength(ALL_LISTINGS.length);
  });

  it("filters by kind", async () => {
    const sale = await repo.getListings({ kind: "sale" });
    const rent = await repo.getListings({ kind: "rent" });

    expect(sale).toHaveLength(24);
    expect(rent).toHaveLength(16);
    expect(sale.every((listing) => listing.kind === "sale")).toBe(true);
    expect(rent.every((listing) => listing.kind === "rent")).toBe(true);
  });

  it("filters by price overlap", async () => {
    const results = await repo.getListings({
      kind: "sale",
      maxPrice: 2_100_000_000,
    });

    expect(results.length).toBeGreaterThan(0);

    for (const listing of results) {
      expect(getListingSummary(listing).minPriceVnd).toBeLessThanOrEqual(
        2_100_000_000,
      );
    }

    // Azura's cheapest plan sits exactly on the boundary.
    expect(results.some((listing) => listing.slug.includes("azura"))).toBe(
      true,
    );
  });

  it("filters beds and baths with at-least semantics", async () => {
    const byBeds = await repo.getListings({ beds: 3 });
    const byBaths = await repo.getListings({ kind: "sale", baths: 3 });

    expect(byBeds.length).toBeGreaterThan(0);
    expect(
      byBeds.every((listing) => getListingSummary(listing).maxBeds >= 3),
    ).toBe(true);
    expect(
      byBaths.every((listing) => getListingSummary(listing).maxBaths >= 3),
    ).toBe(true);
  });

  it("filters by area overlap", async () => {
    const results = await repo.getListings({ kind: "sale", minArea: 200 });

    expect(results.length).toBeGreaterThan(0);
    expect(
      results.every((listing) => getListingSummary(listing).maxAreaM2 >= 200),
    ).toBe(true);
  });

  it("ORs property types and ANDs amenities and views", async () => {
    const villas = await repo.getListings({ types: ["villa", "commercial"] });
    const poolAndGym = await repo.getListings({ amenities: ["pool", "gym"] });
    const seaAndMountain = await repo.getListings({
      views: ["sea", "mountain"],
    });

    expect(villas.length).toBeGreaterThan(0);
    expect(
      villas.every(
        (listing) =>
          listing.propertyType === "villa" ||
          listing.propertyType === "commercial",
      ),
    ).toBe(true);

    expect(poolAndGym.length).toBeGreaterThan(0);
    expect(
      poolAndGym.every(
        (listing) =>
          listing.amenities.includes("pool") &&
          listing.amenities.includes("gym"),
      ),
    ).toBe(true);

    expect(seaAndMountain.length).toBeGreaterThan(0);
    expect(
      seaAndMountain.every(
        (listing) =>
          listing.views.includes("sea") && listing.views.includes("mountain"),
      ),
    ).toBe(true);
  });

  it("filters by district and featured", async () => {
    const sonTra = await repo.getListings({ district: "son-tra" });
    const featured = await repo.getListings({ featured: true });

    expect(sonTra.length).toBeGreaterThan(0);
    expect(
      sonTra.every((listing) => listing.address.district === "son-tra"),
    ).toBe(true);

    expect(featured.length).toBeGreaterThanOrEqual(6);
    expect(featured.every((listing) => listing.featured)).toBe(true);
  });

  it("searches title, address, amenities and both locales", async () => {
    const myKhe = await repo.getListings({ kind: "sale", q: "bien my khe" });
    const pool = await repo.getListings({ amenities: ["pool"], q: "ho boi" });
    const english = await repo.getListings({ q: "villa", kind: "sale" }, "en");

    expect(
      myKhe.some((listing) => listing.slug === "son-tra-villa-my-khe-01"),
    ).toBe(true);
    expect(pool.length).toBeGreaterThan(0);
    expect(english.length).toBeGreaterThan(0);
  });

  it("applies the keywords filter", async () => {
    const results = await repo.getListings({ keywords: "sun symphony" });

    expect(results).toHaveLength(1);
    expect(results[0]?.slug).toBe("son-tra-sun-symphony-residence-06");
  });

  it("sorts recommended by featured then newest", async () => {
    const results = await repo.getListings();
    const featured = results.filter((listing) => listing.featured);

    expect(results[0]?.featured).toBe(true);
    expect(results.slice(0, featured.length)).toEqual(featured);
    expect(featured[0]?.slug).toBe("rent-ngu-hanh-son-apartment-my-an-04");
    expect(
      featured.every(
        (listing, index) =>
          index === 0 ||
          (featured[index - 1]?.listedAt ?? "") >= listing.listedAt,
      ),
    ).toBe(true);
  });

  it("sorts newest, price-asc and price-desc", async () => {
    const newest = await repo.getListings({ sort: "newest" });
    const cheapestSale = await repo.getListings({
      kind: "sale",
      sort: "price-asc",
    });
    const priciestSale = await repo.getListings({
      kind: "sale",
      sort: "price-desc",
    });

    expect(newest[0]?.slug).toBe("rent-ngu-hanh-son-apartment-my-an-04");
    expect(cheapestSale[0]?.slug).toBe("son-tra-apartment-tho-quang-18");
    expect(priciestSale[0]?.slug).toBe("son-tra-villa-my-khe-01");

    for (let index = 1; index < cheapestSale.length; index += 1) {
      const previous = cheapestSale[index - 1];
      const current = cheapestSale[index];

      if (!previous || !current) {
        continue;
      }

      expect(getListingSummary(previous).minPriceVnd).toBeLessThanOrEqual(
        getListingSummary(current).minPriceVnd,
      );
    }

    for (let index = 1; index < priciestSale.length; index += 1) {
      const previous = priciestSale[index - 1];
      const current = priciestSale[index];

      if (!previous || !current) {
        continue;
      }

      expect(getListingSummary(previous).maxPriceVnd).toBeGreaterThanOrEqual(
        getListingSummary(current).maxPriceVnd,
      );
    }
  });

  it("does not mutate the seed input", async () => {
    const before = ALL_LISTINGS.map((listing) => listing.slug);

    await repo.getListings({ sort: "price-asc" });

    expect(ALL_LISTINGS.map((listing) => listing.slug)).toEqual(before);
  });
});

describe("getListingBySlug", () => {
  it("finds a seeded listing by slug", async () => {
    const listing = await repo.getListingBySlug("son-tra-azura-da-nang-03");

    expect(listing?.listingType).toBe("building");
  });

  it("returns null for an unknown slug", async () => {
    await expect(repo.getListingBySlug("missing-listing")).resolves.toBeNull();
  });

  it("deduplicates photos that resolve to the same URL", async () => {
    const slug = "son-tra-villa-my-khe-01";
    const before = await repo.getListingBySlug(slug);
    const source = before?.images[0];

    if (!before || !source) {
      throw new Error("Missing seeded listing image");
    }

    await db.insert(listingImages).values({
      listingId: before.id,
      externalUrl: source.url,
      width: source.width ?? 1200,
      height: source.height ?? 800,
      blurDataUrl: source.blurDataUrl ?? "",
      altVi: source.alt.vi,
      altEn: source.alt.en,
      pending: false,
      sortOrder: 99,
      isCover: false,
    });

    try {
      const listing = await repo.getListingBySlug(slug);
      const urls = listing?.images.map((image) => image.url) ?? [];

      expect(urls).toHaveLength(before.images.length);
      expect(new Set(urls).size).toBe(urls.length);
    } finally {
      await db
        .delete(listingImages)
        .where(
          and(
            eq(listingImages.listingId, before.id),
            eq(listingImages.sortOrder, 99),
          ),
        );
    }
  });
});

describe("getFeaturedListings", () => {
  it("returns featured listings in recommended order", async () => {
    const featured = await repo.getFeaturedListings(4);

    expect(featured).toHaveLength(4);
    expect(featured.every((listing) => listing.featured)).toBe(true);
    expect(featured[0]?.slug).toBe("rent-ngu-hanh-son-apartment-my-an-04");
  });

  it("returns an empty list for a non-positive limit", async () => {
    await expect(repo.getFeaturedListings(0)).resolves.toEqual([]);
  });
});

describe("getFeaturedOrNewestListings", () => {
  it("returns featured listings when there are enough", async () => {
    const listings = await repo.getFeaturedOrNewestListings(4);

    expect(listings).toHaveLength(4);
    expect(listings.every((listing) => listing.featured)).toBe(true);
  });

  it("tops up with the newest listings when featured run out", async () => {
    const featuredCount = ALL_LISTINGS.filter(
      (listing) => listing.featured,
    ).length;
    const limit = featuredCount + 3;
    const listings = await repo.getFeaturedOrNewestListings(limit);

    expect(listings).toHaveLength(limit);
    expect(new Set(listings.map((listing) => listing.id)).size).toBe(limit);
    expect(
      listings.slice(0, featuredCount).every((listing) => listing.featured),
    ).toBe(true);

    const topUp = listings.slice(featuredCount);

    expect(topUp.every((listing) => !listing.featured)).toBe(true);

    for (let index = 1; index < topUp.length; index += 1) {
      const previous = topUp[index - 1]?.listedAt ?? "";
      const current = topUp[index]?.listedAt ?? "";

      expect(previous.localeCompare(current)).toBeGreaterThanOrEqual(0);
    }
  });

  it("returns an empty list for a non-positive limit", async () => {
    await expect(repo.getFeaturedOrNewestListings(0)).resolves.toEqual([]);
  });
});

describe("getSimilarListings", () => {
  it("returns related listings of the same kind", async () => {
    const villa = await repo.getListingBySlug("son-tra-villa-my-khe-01");

    if (!villa) {
      throw new Error("Missing seeded villa");
    }

    const similar = await repo.getSimilarListings(villa, 4);

    expect(similar).toHaveLength(4);
    expect(similar.every((listing) => listing.slug !== villa.slug)).toBe(true);
    expect(similar.every((listing) => listing.kind === villa.kind)).toBe(true);
  });

  it("returns an empty list for a non-positive limit", async () => {
    const villa = await repo.getListingBySlug("son-tra-villa-my-khe-01");

    if (!villa) {
      throw new Error("Missing seeded villa");
    }

    await expect(repo.getSimilarListings(villa, 0)).resolves.toEqual([]);
  });
});

describe("getDistricts", () => {
  it("returns all seven districts", async () => {
    const districts = await repo.getDistricts();

    expect(districts).toEqual(DISTRICTS);
    expect(districts.map((district) => district.id)).toEqual([
      "hai-chau",
      "son-tra",
      "ngu-hanh-son",
      "thanh-khe",
      "lien-chieu",
      "cam-le",
      "hoa-vang",
    ]);
  });
});
