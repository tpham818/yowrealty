import type { Locale } from "@/i18n/routing";
import { getDistrict } from "@/lib/data/districts";
import { AMENITY_LABELS } from "@/lib/data/taxonomy";
import type { ListingBreadcrumb } from "@/lib/listings/breadcrumbs";
import { getListingSummary } from "@/lib/listings/summary";
import type { Listing } from "@/types/listing";

import { absoluteUrl } from "./site";

export interface ListingStructuredDataOptions {
  breadcrumbs: readonly ListingBreadcrumb[];
  /** Localized city name, e.g. `Đà Nẵng` / `Da Nang`. */
  cityLabel: string;
}

type JsonLd = Record<string, unknown>;

/**
 * Listing + breadcrumb structured data. Buildings are modeled as
 * `ApartmentComplex` with an aggregate offer and available-unit count; other
 * property types are a `Residence` with a single offer.
 */
export function buildListingStructuredData(
  listing: Listing,
  locale: Locale,
  { breadcrumbs, cityLabel }: ListingStructuredDataOptions,
): JsonLd[] {
  const summary = getListingSummary(listing);
  const districtName = getDistrict(listing.address.district)?.name;
  const isBuilding = listing.listingType === "building";
  const path = `/${locale}/homes/${listing.urlPath ?? listing.slug}`;
  const url = absoluteUrl(path);

  const address = {
    "@type": "PostalAddress",
    streetAddress: `${listing.address.street}, ${listing.address.ward}`,
    addressLocality: districtName ?? cityLabel,
    addressRegion: cityLabel,
    addressCountry: "VN",
  };

  const floorSize = isBuilding
    ? {
        "@type": "QuantitativeValue",
        minValue: summary.minAreaM2,
        maxValue: summary.maxAreaM2,
        unitCode: "MTK",
      }
    : {
        "@type": "QuantitativeValue",
        value: listing.areaM2,
        unitCode: "MTK",
      };

  const offers = isBuilding
    ? {
        "@type": "AggregateOffer",
        priceCurrency: "VND",
        lowPrice: summary.minPriceVnd,
        highPrice: summary.maxPriceVnd,
        offerCount: summary.unitsAvailable ?? 0,
        availability: "https://schema.org/InStock",
        url,
      }
    : {
        "@type": "Offer",
        priceCurrency: "VND",
        price: listing.priceVnd,
        availability: "https://schema.org/InStock",
        url,
      };

  const listingLd: JsonLd = {
    "@context": "https://schema.org",
    "@type": isBuilding ? "ApartmentComplex" : "Residence",
    name: listing.title[locale],
    description: listing.description[locale],
    url,
    image: listing.images.map((image) => image.url),
    address,
    geo: {
      "@type": "GeoCoordinates",
      latitude: listing.coords.lat,
      longitude: listing.coords.lng,
    },
    floorSize,
    offers,
  };

  if (listing.amenities.length > 0) {
    listingLd.amenityFeature = listing.amenities.map((amenity) => ({
      "@type": "LocationFeatureSpecification",
      name: AMENITY_LABELS[amenity][locale],
      value: true,
    }));
  }

  if (isBuilding) {
    listingLd.numberOfAvailableAccommodationUnits = summary.unitsAvailable ?? 0;
  } else if (listing.beds > 0) {
    listingLd.numberOfRooms = listing.beds;
  }

  const breadcrumbLd: JsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbs.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(`/${locale}${item.href}`),
    })),
  };

  return [listingLd, breadcrumbLd];
}

/**
 * JSON-LD is data, but it is inlined into HTML. Escape `<` so a fixture title
 * containing `</script>` cannot close the tag.
 */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
