// @vitest-environment node

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { BLOG_FIXTURES } from "@/lib/data/blog-fixtures";
import { ALL_LISTINGS } from "@/lib/data/listings";
import { DISTRICTS } from "@/lib/data/districts";
import { applyFilters } from "@/lib/filters/apply";
import { AMENITIES, PROPERTY_TYPES, VIEWS } from "@/lib/filters/schema";
import type { Locale } from "@/i18n/routing";
import {
  createDbListingRepository,
  type DbListingRepository,
} from "@/lib/listings/db-repository";
import { rankSimilarListings } from "@/lib/listings/similar";
import type { ListingFilters, ListingSort } from "@/types/listing";

import * as schema from "./schema";
import { refreshListingSummary, seedDatabase } from "./seed";
import { createTestDatabase } from "./testing";

let client: Awaited<ReturnType<typeof createTestDatabase>>["client"];
let db: Awaited<ReturnType<typeof createTestDatabase>>["db"];
let repo: DbListingRepository;

beforeAll(async () => {
  const testDatabase = await createTestDatabase();

  client = testDatabase.client;
  db = testDatabase.db;
  repo = createDbListingRepository(db);
  await seedDatabase(db, { reset: true });
});

afterAll(async () => {
  await client.close();
});

async function fixtureSlugs(filters: ListingFilters): Promise<string[]> {
  return applyFilters(ALL_LISTINGS, filters).map((listing) => listing.slug);
}

describe("seed", () => {
  it("converts every fixture and is idempotent", async () => {
    await seedDatabase(db);

    const rows = await db.select().from(schema.listings);
    const sale = rows.filter((row) => row.kind === "sale");
    const rent = rows.filter((row) => row.kind === "rent");
    const buildings = rows.filter((row) => row.listingType === "building");

    expect(rows).toHaveLength(40);
    expect(sale).toHaveLength(24);
    expect(rent).toHaveLength(16);
    expect(buildings).toHaveLength(3);
    expect(new Set(rows.map((row) => row.slug)).size).toBe(40);
    expect(rows.every((row) => row.status === "published")).toBe(true);
    expect(rows.every((row) => row.publishedAt !== null)).toBe(true);

    const fixtureUnits = ALL_LISTINGS.reduce(
      (total, listing) =>
        total + (listing.listingType === "building" ? listing.units.length : 0),
      0,
    );
    const seededUnits = await db.select().from(schema.units);

    expect(seededUnits).toHaveLength(fixtureUnits);
    expect(seededUnits.length).toBeGreaterThan(0);
  });

  it("seeds the published and draft blog fixtures", async () => {
    const rows = await db.select().from(schema.blogPosts);
    const publishedFixtures = BLOG_FIXTURES.filter(
      (post) => (post.status ?? "published") === "published",
    );
    const draftFixtures = BLOG_FIXTURES.filter(
      (post) => (post.status ?? "published") === "draft",
    );
    const publishedRows = rows.filter((row) => row.status === "published");
    const draftRows = rows.filter((row) => row.status === "draft");

    expect(rows).toHaveLength(BLOG_FIXTURES.length);
    expect(new Set(rows.map((row) => row.slug)).size).toBe(
      BLOG_FIXTURES.length,
    );
    expect(publishedRows).toHaveLength(publishedFixtures.length);
    expect(draftRows).toHaveLength(draftFixtures.length);
    expect(publishedRows.every((row) => row.publishedAt !== null)).toBe(true);
    expect(draftRows.every((row) => row.publishedAt === null)).toBe(true);
    expect(rows.every((row) => row.bodyVi.trim().length > 0)).toBe(true);
    expect(rows.every((row) => row.bodyEn.trim().length > 0)).toBe(true);
  });

  it("stores one public source per image and image metadata", async () => {
    const images = await db.select().from(schema.listingImages);

    expect(images.length).toBeGreaterThan(0);

    for (const image of images) {
      expect(image.storageKey === null).not.toBe(image.externalUrl === null);
      expect(image.externalUrl?.startsWith("https://")).toBe(true);
      expect(image.width).toBeGreaterThan(0);
      expect(image.height).toBeGreaterThan(0);
      expect(image.blurDataUrl).toMatch(/^data:image\//);
      expect(image.altVi.trim()).not.toBe("");
      expect(image.altEn.trim()).not.toBe("");
    }
  });

  it("stores district lookups in display order", async () => {
    const districts = await repo.getDistricts();

    expect(districts.map((district) => district.id)).toEqual(
      DISTRICTS.map((district) => district.id),
    );
  });
});

describe("filter parity", () => {
  const cases: ListingFilters[] = [
    {},
    { kind: "sale" },
    { kind: "rent" },
    { kind: "sale", maxPrice: 2_100_000_000 },
    { minPrice: 10_000_000_000, maxPrice: 16_000_000_000 },
    { beds: 3 },
    { kind: "sale", baths: 3 },
    { kind: "sale", minArea: 200 },
    { types: ["villa", "commercial"] },
    { amenities: ["pool", "gym"] },
    { views: ["sea", "mountain"] },
    { district: "son-tra" },
    { featured: true },
    { q: "bien my khe", kind: "sale" },
    { q: "biển mỹ khê", kind: "sale" },
    { q: "villa", kind: "sale" },
    { amenities: ["pool"], q: "ho boi" },
    { keywords: "sun symphony" },
  ];

  for (const filters of cases) {
    it(`matches fixtures for ${JSON.stringify(filters)}`, async () => {
      const [expected, actual] = await Promise.all([
        fixtureSlugs(filters),
        repo
          .getListings(filters)
          .then((listings) => listings.map((listing) => listing.slug)),
      ]);

      expect([...actual].sort()).toEqual([...expected].sort());
    });
  }

  const sorts: ListingSort[] = [
    "recommended",
    "newest",
    "price-asc",
    "price-desc",
  ];

  for (const sort of sorts) {
    for (const kind of ["sale", "rent"] as const) {
      it(`orders ${kind} by ${sort} like fixtures`, async () => {
        const filters = { kind, sort };
        const expected = await fixtureSlugs(filters);
        const actual = (await repo.getListings(filters)).map(
          (listing) => listing.slug,
        );

        expect(actual).toEqual(expected);
      });
    }
  }

  it("supports the taxonomy filter vocabulary", async () => {
    const filters: ListingFilters = {
      types: [...PROPERTY_TYPES],
      amenities: [AMENITIES[0]!],
      views: [VIEWS[0]!],
    };
    const expected = await fixtureSlugs(filters);
    const actual = (await repo.getListings(filters)).map(
      (listing) => listing.slug,
    );

    expect([...actual].sort()).toEqual([...expected].sort());
  });

  it("is locale-independent for search", async () => {
    const expected = await fixtureSlugs({ q: "villa" });
    const actual = (
      await repo.getListings({ q: "villa" }, "en" satisfies Locale)
    ).map((listing) => listing.slug);

    expect([...actual].sort()).toEqual([...expected].sort());
  });

  it("matches featured rows and the home-page top-up", async () => {
    const featuredCount = ALL_LISTINGS.filter(
      (listing) => listing.featured,
    ).length;
    const expectedFeatured = applyFilters(
      ALL_LISTINGS,
      { featured: true },
      "vi",
    )
      .slice(0, 4)
      .map((listing) => listing.slug);
    const actualFeatured = (await repo.getFeaturedListings(4)).map(
      (listing) => listing.slug,
    );

    expect(actualFeatured).toEqual(expectedFeatured);

    const limit = featuredCount + 3;
    const expectedTopUp = applyFilters(ALL_LISTINGS, {}, "vi");
    const expected = [
      ...expectedTopUp.filter((listing) => listing.featured),
      ...expectedTopUp
        .filter((listing) => !listing.featured)
        .sort((a, b) => b.listedAt.localeCompare(a.listedAt))
        .slice(0, 3),
    ]
      .slice(0, limit)
      .map((listing) => listing.slug);
    const actual = (await repo.getFeaturedOrNewestListings(limit)).map(
      (listing) => listing.slug,
    );

    expect(actual).toEqual(expected);
  });

  it("matches similar-listing ranking", async () => {
    for (const slug of [
      "son-tra-villa-my-khe-01",
      "son-tra-azura-da-nang-03",
      "rent-son-tra-muong-thanh-ocean-view-01",
    ]) {
      const listing = ALL_LISTINGS.find((entry) => entry.slug === slug);

      if (!listing) {
        throw new Error(`Missing fixture ${slug}`);
      }

      const expected = rankSimilarListings(listing, ALL_LISTINGS, 4).map(
        (entry) => entry.slug,
      );
      const actual = (await repo.getSimilarListings(listing, 4)).map(
        (entry) => entry.slug,
      );

      expect(actual).toEqual(expected);
      expect(new Set(actual).size).toBe(4);
      expect(actual).not.toContain(slug);
    }
  });

  it("reconstructs buildings, floor plans and images", async () => {
    const listing = await repo.getListingBySlug("son-tra-azura-da-nang-03");
    const fixture = ALL_LISTINGS.find(
      (entry) => entry.slug === "son-tra-azura-da-nang-03",
    );

    if (!fixture || fixture.listingType !== "building" || !listing) {
      throw new Error("Missing building fixture");
    }

    expect(listing.listingType).toBe("building");

    if (listing.listingType !== "building") {
      return;
    }

    expect(listing.websiteUrl).toBe(fixture.websiteUrl);
    expect(listing.units.map((unit) => unit.name)).toEqual(
      fixture.units.map((unit) => unit.name),
    );
    expect(listing.units.map((unit) => unit.priceVnd)).toEqual(
      fixture.units.map((unit) => unit.priceVnd),
    );
    expect(listing.units.map((unit) => unit.status)).toEqual(
      fixture.units.map((unit) => unit.status),
    );
    expect(listing.images.map((image) => image.url)).toEqual(
      fixture.images.map((image) => image.url),
    );
    expect(listing.images[0]?.width).toBe(1200);
    expect(listing.images[0]?.height).toBe(800);
  });
});

describe("pagination", () => {
  for (const sort of [
    "recommended",
    "newest",
    "price-asc",
    "price-desc",
  ] as const) {
    it(`walks every ${sort} page without gaps or duplicates`, async () => {
      const expected = (await repo.getListings({ sort })).map(
        (listing) => listing.slug,
      );
      const collected: string[] = [];
      let cursor: string | null = null;
      let pages = 0;

      do {
        const page = await repo.getListingsPage({ sort }, undefined, {
          cursor,
          limit: 7,
        });

        expect(page.total).toBe(expected.length);
        collected.push(...page.listings.map((listing) => listing.slug));
        cursor = page.nextCursor;
        pages += 1;
      } while (cursor && pages < 20);

      expect(pages).toBeGreaterThan(1);
      expect(collected).toEqual(expected);
      expect(new Set(collected).size).toBe(collected.length);
    });
  }
});

describe("publication workflow", () => {
  it("hides draft rows from every public read", async () => {
    const slug = "son-tra-villa-my-khe-01";
    const fixture = ALL_LISTINGS.find((listing) => listing.slug === slug);

    if (!fixture) {
      throw new Error("Missing fixture");
    }

    await db
      .update(schema.listings)
      .set({ status: "draft", publishedAt: null })
      .where(eq(schema.listings.slug, slug));
    await refreshListingSummary(db);

    try {
      await expect(repo.getListingBySlug(slug)).resolves.toBeNull();
      await expect(repo.getPublishedListingSlugs()).resolves.not.toContain(
        slug,
      );

      const visible = await repo.getListings({ kind: "sale" });

      expect(visible.some((listing) => listing.slug === slug)).toBe(false);
    } finally {
      await db
        .update(schema.listings)
        .set({
          status: "published",
          publishedAt: new Date(`${fixture.listedAt}T00:00:00.000Z`),
        })
        .where(eq(schema.listings.slug, slug));
      await refreshListingSummary(db);
    }

    await expect(repo.getListingBySlug(slug)).resolves.not.toBeNull();

    await db
      .update(schema.listings)
      .set({ status: "archived", archivedAt: new Date() })
      .where(eq(schema.listings.slug, slug));
    await refreshListingSummary(db);

    try {
      await expect(repo.getListingBySlug(slug)).resolves.toBeNull();
      await expect(repo.getPublishedListingSlugs()).resolves.not.toContain(
        slug,
      );
    } finally {
      await db
        .update(schema.listings)
        .set({ status: "published", archivedAt: null })
        .where(eq(schema.listings.slug, slug));
      await refreshListingSummary(db);
    }
  });
});
