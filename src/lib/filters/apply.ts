import type { Locale } from "@/i18n/routing";
import { compareSlugs } from "@/lib/listings/slug";
import { getListingSummary } from "@/lib/listings/summary";
import type { Listing, ListingFilters, ListingSort } from "@/types/listing";

import {
  matchesAmenities,
  matchesArea,
  matchesBaths,
  matchesBeds,
  matchesDistrict,
  matchesFeatured,
  matchesKind,
  matchesPrice,
  matchesQuery,
  matchesTypes,
  matchesUnavailableReports,
  matchesViews,
} from "./predicates";

/**
 * Pure, synchronous filtering and sorting for the seed parity suite. The public
 * site filters in Postgres; the repository imports only the shared defaults.
 */

export const DEFAULT_SORT: ListingSort = "recommended";
export const DEFAULT_LOCALE: Locale = "vi";

function compareBySlug(a: Listing, b: Listing): number {
  return compareSlugs(a.slug, b.slug);
}

function compareRecommended(a: Listing, b: Listing): number {
  if (Boolean(a.featured) !== Boolean(b.featured)) {
    return a.featured ? -1 : 1;
  }

  return b.listedAt.localeCompare(a.listedAt) || compareBySlug(a, b);
}

export function compareListings(
  sort: ListingSort = DEFAULT_SORT,
): (a: Listing, b: Listing) => number {
  switch (sort) {
    case "newest":
      return (a, b) =>
        b.listedAt.localeCompare(a.listedAt) || compareBySlug(a, b);
    case "price-asc":
      return (a, b) =>
        getListingSummary(a).minPriceVnd - getListingSummary(b).minPriceVnd ||
        compareBySlug(a, b);
    case "price-desc":
      return (a, b) =>
        getListingSummary(b).maxPriceVnd - getListingSummary(a).maxPriceVnd ||
        compareBySlug(a, b);
    case "recommended":
      return compareRecommended;
  }
}

export function matchesFilters(
  listing: Listing,
  filters: ListingFilters,
  locale: Locale = DEFAULT_LOCALE,
): boolean {
  const summary = getListingSummary(listing);

  return (
    matchesKind(listing, filters.kind) &&
    matchesQuery(listing, locale, filters.q) &&
    matchesQuery(listing, locale, filters.keywords) &&
    matchesPrice(summary, filters.minPrice, filters.maxPrice) &&
    matchesArea(summary, filters.minArea, filters.maxArea) &&
    matchesBeds(summary, filters.beds) &&
    matchesBaths(summary, filters.baths) &&
    matchesTypes(listing, filters.types) &&
    matchesAmenities(listing, filters.amenities) &&
    matchesViews(listing, filters.views) &&
    matchesDistrict(listing, filters.district) &&
    matchesFeatured(listing, filters.featured) &&
    matchesUnavailableReports(listing, filters.hideUnavailableReports)
  );
}

/**
 * Apply every parsed filter and sort. Returns a new array; the input is never
 * mutated.
 */
export function applyFilters(
  listings: readonly Listing[],
  filters: ListingFilters = {},
  locale: Locale = DEFAULT_LOCALE,
): Listing[] {
  return listings
    .filter((listing) => matchesFilters(listing, filters, locale))
    .sort(compareListings(filters.sort ?? DEFAULT_SORT));
}
