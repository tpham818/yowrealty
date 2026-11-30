import { describe, expect, it } from "vitest";

import { DISTRICTS } from "@/lib/data/districts";
import { ALL_LISTINGS } from "@/lib/data/listings";
import { getListingSummary } from "@/lib/listings/summary";

import {
  getDistricts,
  getFeaturedListings,
  getFeaturedOrNewestListings,
  getListingBySlug,
  getListings,
  getSimilarListings,
} from "./repository";

describe("getListings", () => {
  it("returns every listing by default", async () => {
    await expect(getListings()).resolves.toHaveLength(ALL_LISTINGS.length);
  });

  it("filters by kind", async () => {
    const sale = await getListings({ kind: "sale" });
    const rent = await getListings({ kind: "rent" });

    expect(sale).toHaveLength(24);
    expect(rent).toHaveLength(16);
    expect(sale.every((listing) => listing.kind === "sale")).toBe(true);
    expect(rent.every((listing) => listing.kind === "rent")).toBe(true);
  });

  it("filters by price overlap", async () => {
    const results = await getListings({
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
    const byBeds = await getListings({ beds: 3 });
    const byBaths = await getListings({ kind: "sale", baths: 3 });

    expect(byBeds.length).toBeGreaterThan(0);
    expect(
      byBeds.every((listing) => getListingSummary(listing).maxBeds >= 3),
    ).toBe(true);
    expect(
      byBaths.every((listing) => getListingSummary(listing).maxBaths >= 3),
    ).toBe(true);
  });

  it("filters by area overlap", async () => {
    const results = await getListings({ kind: "sale", minArea: 200 });

    expect(results.length).toBeGreaterThan(0);
    expect(
      results.every((listing) => getListingSummary(listing).maxAreaM2 >= 200),
    ).toBe(true);
  });

  it("ORs property types and ANDs amenities and views", async () => {
    const villas = await getListings({ types: ["villa", "shophouse"] });
    const poolAndGym = await getListings({ amenities: ["pool", "gym"] });
    const seaAndMountain = await getListings({ views: ["sea", "mountain"] });

    expect(villas.length).toBeGreaterThan(0);
    expect(
      villas.every(
        (listing) =>
          listing.propertyType === "villa" ||
          listing.propertyType === "shophouse",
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
    const sonTra = await getListings({ district: "son-tra" });
    const featured = await getListings({ featured: true });

    expect(sonTra.length).toBeGreaterThan(0);
    expect(
      sonTra.every((listing) => listing.address.district === "son-tra"),
    ).toBe(true);

    expect(featured.length).toBeGreaterThanOrEqual(6);
    expect(featured.every((listing) => listing.featured)).toBe(true);
  });

  it("searches title, address, amenities and both locales", async () => {
    const myKhe = await getListings({ kind: "sale", q: "bien my khe" });
    const pool = await getListings({ amenities: ["pool"], q: "ho boi" });
    const english = await getListings({ q: "villa", kind: "sale" }, "en");

    expect(
      myKhe.some((listing) => listing.slug === "son-tra-villa-my-khe-01"),
    ).toBe(true);
    expect(pool.length).toBeGreaterThan(0);
    expect(english.length).toBeGreaterThan(0);
  });

  it("applies the keywords filter", async () => {
    const results = await getListings({ keywords: "sun symphony" });

    expect(results).toHaveLength(1);
    expect(results[0]?.slug).toBe("son-tra-sun-symphony-residence-06");
  });

  it("sorts recommended by featured then newest", async () => {
    const results = await getListings();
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
    const newest = await getListings({ sort: "newest" });
    const cheapestSale = await getListings({ kind: "sale", sort: "price-asc" });
    const priciestSale = await getListings({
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

  it("does not mutate the fixture array", async () => {
    const before = ALL_LISTINGS.map((listing) => listing.slug);

    await getListings({ sort: "price-asc" });

    expect(ALL_LISTINGS.map((listing) => listing.slug)).toEqual(before);
  });
});

describe("getListingBySlug", () => {
  it("finds a fixture by slug", async () => {
    const listing = await getListingBySlug("son-tra-azura-da-nang-03");

    expect(listing?.listingType).toBe("building");
  });

  it("returns null for an unknown slug", async () => {
    await expect(getListingBySlug("missing-listing")).resolves.toBeNull();
  });
});

describe("getFeaturedListings", () => {
  it("returns featured listings in recommended order", async () => {
    const featured = await getFeaturedListings(4);

    expect(featured).toHaveLength(4);
    expect(featured.every((listing) => listing.featured)).toBe(true);
    expect(featured[0]?.slug).toBe("rent-ngu-hanh-son-apartment-my-an-04");
  });

  it("returns an empty list for a non-positive limit", async () => {
    await expect(getFeaturedListings(0)).resolves.toEqual([]);
  });
});

describe("getFeaturedOrNewestListings", () => {
  it("returns featured listings when there are enough", async () => {
    const listings = await getFeaturedOrNewestListings(4);

    expect(listings).toHaveLength(4);
    expect(listings.every((listing) => listing.featured)).toBe(true);
  });

  it("tops up with the newest listings when featured run out", async () => {
    const featuredCount = ALL_LISTINGS.filter(
      (listing) => listing.featured,
    ).length;
    const limit = featuredCount + 3;
    const listings = await getFeaturedOrNewestListings(limit);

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
    await expect(getFeaturedOrNewestListings(0)).resolves.toEqual([]);
  });
});

describe("getSimilarListings", () => {
  it("returns related listings of the same kind", async () => {
    const villa = await getListingBySlug("son-tra-villa-my-khe-01");

    if (!villa) {
      throw new Error("Missing villa fixture");
    }

    const similar = await getSimilarListings(villa, 4);

    expect(similar).toHaveLength(4);
    expect(similar.every((listing) => listing.slug !== villa.slug)).toBe(true);
    expect(similar.every((listing) => listing.kind === villa.kind)).toBe(true);
  });

  it("returns an empty list for a non-positive limit", async () => {
    const villa = await getListingBySlug("son-tra-villa-my-khe-01");

    if (!villa) {
      throw new Error("Missing villa fixture");
    }

    await expect(getSimilarListings(villa, 0)).resolves.toEqual([]);
  });
});

describe("getDistricts", () => {
  it("returns all seven districts", async () => {
    const districts = await getDistricts();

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
