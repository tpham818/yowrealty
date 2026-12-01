import { describe, expect, it } from "vitest";

import { ALL_LISTINGS } from "@/lib/data/listings";
import { getListingBreadcrumbs } from "@/lib/listings/breadcrumbs";
import type { Listing } from "@/types/listing";

import { buildListingStructuredData, serializeJsonLd } from "./listing-json-ld";
import { absoluteUrl } from "./site";

function findBySlug(slug: string): Listing {
  const listing = ALL_LISTINGS.find((candidate) => candidate.slug === slug);

  if (!listing) {
    throw new Error(`Missing fixture ${slug}`);
  }

  return listing;
}

describe("buildListingStructuredData", () => {
  it("models a building as ApartmentComplex with an aggregate offer", () => {
    const listing = findBySlug("son-tra-azura-da-nang-03");
    const breadcrumbs = getListingBreadcrumbs(listing, "vi", "Mua nhà");
    const [listingLd, breadcrumbLd] = buildListingStructuredData(
      listing,
      "vi",
      { breadcrumbs, cityLabel: "Đà Nẵng" },
    );

    expect(listingLd?.["@type"]).toBe("ApartmentComplex");
    expect(listingLd?.numberOfAvailableAccommodationUnits).toBe(12);
    expect(listingLd?.floorSize).toEqual({
      "@type": "QuantitativeValue",
      minValue: 45,
      maxValue: 100,
      unitCode: "MTK",
    });
    expect(listingLd?.offers).toMatchObject({
      "@type": "AggregateOffer",
      priceCurrency: "VND",
      lowPrice: 2_050_000_000,
      highPrice: 4_600_000_000,
      offerCount: 12,
    });

    expect(breadcrumbLd?.["@type"]).toBe("BreadcrumbList");
    expect(breadcrumbLd?.itemListElement).toEqual([
      expect.objectContaining({
        position: 1,
        name: "Mua nhà",
        item: absoluteUrl("/vi/buy"),
      }),
      expect.objectContaining({
        position: 2,
        name: "Sơn Trà",
        item: absoluteUrl(`/vi/buy?q=${encodeURIComponent("Sơn Trà")}`),
      }),
      expect.objectContaining({
        position: 3,
        name: listing.title.vi,
        item: absoluteUrl(`/vi/homes/${listing.slug}`),
      }),
    ]);
  });

  it("models a single home as Residence with a price offer", () => {
    const listing = findBySlug("son-tra-villa-my-khe-01");
    const breadcrumbs = getListingBreadcrumbs(listing, "en", "Homes for sale");
    const [listingLd] = buildListingStructuredData(listing, "en", {
      breadcrumbs,
      cityLabel: "Da Nang",
    });

    expect(listingLd?.["@type"]).toBe("Residence");
    expect(listingLd?.numberOfRooms).toBe(4);
    expect(listingLd?.floorSize).toEqual({
      "@type": "QuantitativeValue",
      value: 220,
      unitCode: "MTK",
    });
    expect(listingLd?.offers).toMatchObject({
      "@type": "Offer",
      priceCurrency: "VND",
      price: 18_500_000_000,
    });
    expect(listingLd?.address).toMatchObject({
      "@type": "PostalAddress",
      addressCountry: "VN",
      addressRegion: "Da Nang",
    });
  });

  it("escapes closing script tags in serialized JSON-LD", () => {
    expect(
      serializeJsonLd({ name: "</script><script>alert(1)</script>" }),
    ).toContain("\\u003c/script>");

    expect(serializeJsonLd({ name: "</script>" })).not.toContain("</script>");
  });
});
