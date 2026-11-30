import { afterEach, describe, expect, it, vi } from "vitest";

import { ALL_LISTINGS } from "@/lib/data/listings";
import type { Listing } from "@/types/listing";

import {
  buildListingMetadata,
  isIndexingAllowed,
  truncateDescription,
} from "./listing-metadata";

function findBySlug(slug: string): Listing {
  const listing = ALL_LISTINGS.find((candidate) => candidate.slug === slug);

  if (!listing) {
    throw new Error(`Missing fixture ${slug}`);
  }

  return listing;
}

describe("truncateDescription", () => {
  it("keeps short copy unchanged", () => {
    expect(truncateDescription("Short copy", 40)).toBe("Short copy");
  });

  it("trims at a word boundary and adds an ellipsis", () => {
    const result = truncateDescription(
      "A long description that should stop before a word is cut in half",
      32,
    );

    expect(result.endsWith("…")).toBe(true);
    expect(result.length).toBeLessThanOrEqual(32);
    expect(result).not.toContain(" hal");
  });
});

describe("buildListingMetadata", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("builds canonical, hreflang, OG image and a noindex robots tag", () => {
    const listing = findBySlug("son-tra-villa-my-khe-01");
    const metadata = buildListingMetadata(listing, "vi", {
      siteName: "YOW Realty",
    });

    expect(metadata.title).toBe(listing.title.vi);
    expect(metadata.description).toBe(listing.description.vi);
    expect(metadata.alternates?.canonical).toBe(`/vi/homes/${listing.slug}`);
    expect(metadata.alternates?.languages).toEqual({
      vi: `/vi/homes/${listing.slug}`,
      en: `/en/homes/${listing.slug}`,
      "x-default": `/vi/homes/${listing.slug}`,
    });
    expect(metadata.openGraph?.images).toEqual([
      { url: listing.images[0]?.url, alt: listing.images[0]?.alt.vi },
    ]);
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("allows indexing only when the public flag is true", () => {
    vi.stubEnv("NEXT_PUBLIC_ALLOW_INDEXING", "false");
    expect(isIndexingAllowed()).toBe(false);
    expect(
      buildListingMetadata(findBySlug("son-tra-villa-my-khe-01"), "en", {
        siteName: "YOW Realty",
      }).robots,
    ).toEqual({ index: false, follow: false });

    vi.stubEnv("NEXT_PUBLIC_ALLOW_INDEXING", "true");
    expect(isIndexingAllowed()).toBe(true);
    expect(
      buildListingMetadata(findBySlug("son-tra-villa-my-khe-01"), "en", {
        siteName: "YOW Realty",
      }).robots,
    ).toBeUndefined();
  });

  it("truncates long fixture descriptions", () => {
    const listing: Listing = {
      ...findBySlug("son-tra-azura-da-nang-03"),
      description: {
        vi: "Mô tả dài ".repeat(40),
        en: "A long description ".repeat(40),
      },
    };
    const metadata = buildListingMetadata(listing, "vi", {
      siteName: "YOW Realty",
    });

    expect(metadata.description?.endsWith("…")).toBe(true);
    expect(metadata.description?.length).toBeLessThanOrEqual(160);
  });
});
