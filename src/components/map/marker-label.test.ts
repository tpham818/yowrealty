import { describe, expect, it } from "vitest";

import { ALL_LISTINGS } from "@/lib/data/listings";
import { toMapListing } from "@/lib/listings/map-listing";
import type { MapListing } from "@/types/listing";

import { getMarkerPriceLabel } from "./marker-label";

function findBySlug(slug: string): MapListing {
  const listing = ALL_LISTINGS.find((candidate) => candidate.slug === slug);

  if (!listing) {
    throw new Error(`Missing fixture ${slug}`);
  }

  return toMapListing(listing);
}

describe("getMarkerPriceLabel", () => {
  it("uses the short VND price in Vietnamese", () => {
    expect(
      getMarkerPriceLabel(findBySlug("son-tra-villa-my-khe-01"), "vi"),
    ).toBe("18,5 tỷ");
  });

  it("abbreviates the approximate USD price in English map bubbles", () => {
    expect(
      getMarkerPriceLabel(findBySlug("son-tra-villa-my-khe-01"), "en"),
    ).toBe("$712K");
  });

  it("prefixes buildings with the localized from label", () => {
    expect(
      getMarkerPriceLabel(findBySlug("son-tra-azura-da-nang-03"), "vi", "Từ"),
    ).toBe("Từ 2,1 tỷ");
  });

  it("does not prefix single listings", () => {
    expect(
      getMarkerPriceLabel(findBySlug("son-tra-villa-my-khe-01"), "vi", "Từ"),
    ).toBe("18,5 tỷ");
  });
});
