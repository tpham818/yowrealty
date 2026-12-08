import type { Locale } from "@/i18n/routing";
import { normalizeSearchText } from "@/lib/filters/text";
import { buildListingSearchText } from "@/lib/listings/search-text";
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
 * Pure filter predicates used by the parity suite. The Postgres repository
 * mirrors these semantics in SQL (`db-repository.ts`).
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

export { normalizeSearchText };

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

export function matchesUnavailableReports(
  listing: Listing,
  hideUnavailableReports?: boolean,
): boolean {
  return (
    !hideUnavailableReports || (listing.trust?.unavailableReports ?? 0) === 0
  );
}

/**
 * Case- and diacritic-insensitive search across title, description, address,
 * district, property type and the localized amenity/view vocabulary.
 *
 * Every whitespace-separated token must appear, so "bien my khe" matches
 * "Villa ... biển Mỹ Khê". `locale` is accepted for call-site compatibility;
 * the search document intentionally contains both locales.
 */
export function matchesQuery(
  listing: Listing,
  _locale: Locale,
  q?: string,
): boolean {
  const query = normalizeSearchText(q ?? "");

  if (!query) {
    return true;
  }

  const haystack = buildListingSearchText(listing);

  return query.split(" ").every((token) => haystack.includes(token));
}
