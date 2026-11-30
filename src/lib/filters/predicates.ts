import type { Locale } from "@/i18n/routing";
import { getDistrict } from "@/lib/data/districts";
import {
  AMENITY_LABELS,
  KIND_LABELS,
  PROPERTY_TYPE_LABELS,
  VIEW_LABELS,
} from "@/lib/data/taxonomy";
import type {
  Amenity,
  DistrictId,
  Listing,
  ListingKind,
  ListingSummary,
  PropertyType,
  ViewId,
} from "@/types/listing";

/**
 * Pure filter predicates shared by the repository (build time) and the
 * browser-side results page (YOW-0007).
 *
 * Semantics:
 * - Bed, bath filters are "at least" filters, like Zillow: `beds=2` matches a
 *   building whose largest plan has 2+ bedrooms.
 * - Price and area filters use range overlap: a listing matches when the
 *   requested range intersects the listing's min/max range.
 * - Amenity and view filters require every selected value (AND).
 * - Property type requires any selected value (OR).
 * - An empty selection means "no constraint".
 */

const DIACRITIC_MARKS = /[\u0300-\u036f]/g;

/** Lowercase, strip Vietnamese diacritics and collapse whitespace. */
export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(DIACRITIC_MARKS, "")
    .replace(/đ/g, "d")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchesKind(listing: Listing, kind?: ListingKind): boolean {
  return kind === undefined || listing.kind === kind;
}

export function matchesPrice(
  range: ListingSummary,
  minPrice?: number,
  maxPrice?: number,
): boolean {
  const lower = minPrice ?? Number.NEGATIVE_INFINITY;
  const upper = maxPrice ?? Number.POSITIVE_INFINITY;

  return range.maxPriceVnd >= lower && range.minPriceVnd <= upper;
}

export function matchesArea(
  range: ListingSummary,
  minArea?: number,
  maxArea?: number,
): boolean {
  const lower = minArea ?? Number.NEGATIVE_INFINITY;
  const upper = maxArea ?? Number.POSITIVE_INFINITY;

  return range.maxAreaM2 >= lower && range.minAreaM2 <= upper;
}

export function matchesBeds(range: ListingSummary, beds?: number): boolean {
  return beds === undefined || range.maxBeds >= beds;
}

export function matchesBaths(range: ListingSummary, baths?: number): boolean {
  return baths === undefined || range.maxBaths >= baths;
}

export function matchesTypes(
  listing: Listing,
  types?: PropertyType[],
): boolean {
  return !types?.length || types.includes(listing.propertyType);
}

export function matchesAmenities(
  listing: Listing,
  amenities?: Amenity[],
): boolean {
  return (
    !amenities?.length || amenities.every((a) => listing.amenities.includes(a))
  );
}

export function matchesViews(listing: Listing, views?: ViewId[]): boolean {
  return !views?.length || views.every((view) => listing.views.includes(view));
}

export function matchesDistrict(
  listing: Listing,
  district?: DistrictId,
): boolean {
  return district === undefined || listing.address.district === district;
}

export function matchesFeatured(listing: Listing, featured?: boolean): boolean {
  return featured === undefined || Boolean(listing.featured) === featured;
}

function buildSearchText(listing: Listing, locale: Locale): string {
  const secondary: Locale = locale === "vi" ? "en" : "vi";
  const district = getDistrict(listing.address.district);

  const parts: string[] = [
    // Primary-locale copy first; the secondary locale widens matches for
    // cross-language queries such as an English "villa" in the VI UI.
    listing.title[locale],
    listing.description[locale],
    listing.address.street[locale],
    listing.address.ward[locale],
    listing.title[secondary],
    listing.description[secondary],
    listing.address.street[secondary],
    listing.address.ward[secondary],
    KIND_LABELS[listing.kind].vi,
    KIND_LABELS[listing.kind].en,
    PROPERTY_TYPE_LABELS[listing.propertyType].vi,
    PROPERTY_TYPE_LABELS[listing.propertyType].en,
  ];

  if (district) {
    parts.push(district.name.vi, district.name.en);
  }

  for (const amenity of listing.amenities) {
    parts.push(AMENITY_LABELS[amenity].vi, AMENITY_LABELS[amenity].en);
  }

  for (const view of listing.views) {
    parts.push(VIEW_LABELS[view].vi, VIEW_LABELS[view].en);
  }

  return parts.join(" ");
}

/**
 * Case- and diacritic-insensitive search across title, description, address,
 * district, property type and the localized amenity/view vocabulary.
 *
 * Every whitespace-separated token must appear, so "bien my khe" matches
 * "Villa ... biển Mỹ Khê".
 */
export function matchesQuery(
  listing: Listing,
  locale: Locale,
  q?: string,
): boolean {
  const query = normalizeSearchText(q ?? "");

  if (!query) {
    return true;
  }

  const haystack = normalizeSearchText(buildSearchText(listing, locale));

  return query.split(" ").every((token) => haystack.includes(token));
}
