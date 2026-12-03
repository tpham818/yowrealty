import { describe, expect, it } from "vitest";

import { ALL_LISTINGS } from "@/lib/data/listings";

import { ensureMapListing, toMapListing } from "./map-listing";
import { getListingSummary } from "./summary";

function findBySlug(slug: string) {
  const listing = ALL_LISTINGS.find((candidate) => candidate.slug === slug);

  if (!listing) {
    throw new Error(`Missing fixture ${slug}`);
  }

  return listing;
}

describe("toMapListing", () => {
  it("keeps the popup fields and precomputes the summary", () => {
    const listing = findBySlug("son-tra-villa-my-khe-01");
    const mapped = toMapListing(listing);

    expect(mapped.id).toBe(listing.id);
    expect(mapped.slug).toBe(listing.slug);
    expect(mapped.title).toEqual(listing.title);
    expect(mapped.address).toEqual(listing.address);
    expect(mapped.coords).toEqual(listing.coords);
    expect(mapped.summary).toEqual(getListingSummary(listing));
  });

  it("caps carousel images at the teaser limit", () => {
    const listing = findBySlug("son-tra-azura-da-nang-03");
    const mapped = toMapListing(listing);

    expect(mapped.images.length).toBeLessThanOrEqual(5);
    expect(mapped.images).toEqual(listing.images.slice(0, 5));
  });

  it("upgrades a full listing from an older cached payload", () => {
    const listing = findBySlug("son-tra-villa-my-khe-01");
    const ensured = ensureMapListing(listing);

    expect(ensured.summary).toEqual(getListingSummary(listing));
  });

  it("leaves an already-mapped listing untouched", () => {
    const mapped = toMapListing(findBySlug("son-tra-villa-my-khe-01"));

    expect(ensureMapListing(mapped)).toBe(mapped);
  });
});
