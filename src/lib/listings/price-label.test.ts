import { describe, expect, it } from "vitest";

import { ALL_LISTINGS } from "@/lib/data/listings";
import type { Listing } from "@/types/listing";

import { getListingPriceLabel } from "./price-label";

function findBySlug(slug: string): Listing {
  const listing = ALL_LISTINGS.find((candidate) => candidate.slug === slug);

  if (!listing) {
    throw new Error(`Missing fixture ${slug}`);
  }

  return listing;
}

describe("getListingPriceLabel", () => {
  it("uses the compact VND price for a single sale listing", () => {
    expect(
      getListingPriceLabel(findBySlug("son-tra-villa-my-khe-01"), "vi", "Từ"),
    ).toBe("18,5 tỷ");
  });

  it("uses a compact VND range for a sale building", () => {
    expect(
      getListingPriceLabel(findBySlug("son-tra-azura-da-nang-03"), "vi", "Từ"),
    ).toBe("Từ 2,1 tỷ – 4,6 tỷ");
  });

  it("uses the compact rent price and suffix for a single rental", () => {
    expect(
      getListingPriceLabel(
        findBySlug("rent-son-tra-apartment-my-khe-02"),
        "vi",
        "Từ",
      ),
    ).toBe("8,5 triệu/tháng");
  });

  it("uses a compact rent range with one suffix for a rental building", () => {
    expect(
      getListingPriceLabel(
        findBySlug("rent-son-tra-muong-thanh-ocean-view-01"),
        "vi",
        "Từ",
      ),
    ).toBe("Từ 6 triệu – 16 triệu/tháng");
  });

  it("uses full approximate USD prices in English", () => {
    expect(
      getListingPriceLabel(findBySlug("son-tra-villa-my-khe-01"), "en", "From"),
    ).toBe("$711,538");
    expect(
      getListingPriceLabel(
        findBySlug("son-tra-azura-da-nang-03"),
        "en",
        "From",
      ),
    ).toBe("From $78,846 – $176,923");
  });
});
