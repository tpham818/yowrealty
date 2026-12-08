import {
  type inferParserType,
  parseAsArrayOf,
  parseAsBoolean,
  parseAsFloat,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
} from "nuqs";

import type { ListingFilters } from "@/types/listing";

import {
  AMENITIES,
  LISTING_SORTS,
  parseFilters,
  PROPERTY_TYPES,
  VIEWS,
} from "./schema";

/**
 * nuqs parsers for the results page. Kept out of `schema.ts` because nuqs is a
 * client library and server pages import the pure `parseFilters` pipeline.
 *
 * `cursor`/`trail` are opaque pagination tokens; every filter change clears
 * them so a stale cursor can never point into a different result set.
 */
export const filterParsers = {
  q: parseAsString,
  minPrice: parseAsInteger,
  maxPrice: parseAsInteger,
  beds: parseAsInteger,
  baths: parseAsFloat,
  types: parseAsArrayOf(parseAsStringLiteral(PROPERTY_TYPES)),
  amenities: parseAsArrayOf(parseAsStringLiteral(AMENITIES)),
  views: parseAsArrayOf(parseAsStringLiteral(VIEWS)),
  minArea: parseAsFloat,
  maxArea: parseAsFloat,
  keywords: parseAsString,
  hideFake: parseAsBoolean,
  hideStale: parseAsBoolean,
  hideUnavailableReports: parseAsBoolean,
  sort: parseAsStringLiteral(LISTING_SORTS).withDefault("recommended"),
  cursor: parseAsString,
  trail: parseAsString,
};

export type FilterQueryState = inferParserType<typeof filterParsers>;

function toRawValue(
  value: string | number | null | undefined,
): string | undefined {
  return value === null || value === undefined ? undefined : String(value);
}

/**
 * Normalize parsed URL state through the same pure pipeline as a deep link, so
 * out-of-range numbers and inverted ranges behave identically on first load and
 * after a history change.
 */
export function toListingFilters(
  state: Partial<FilterQueryState>,
): ListingFilters {
  return parseFilters({
    q: toRawValue(state.q),
    minPrice: toRawValue(state.minPrice),
    maxPrice: toRawValue(state.maxPrice),
    beds: toRawValue(state.beds),
    baths: toRawValue(state.baths),
    types: state.types?.join(","),
    amenities: state.amenities?.join(","),
    views: state.views?.join(","),
    minArea: toRawValue(state.minArea),
    maxArea: toRawValue(state.maxArea),
    keywords: toRawValue(state.keywords),
    hideFake: state.hideFake ? "1" : undefined,
    hideStale: state.hideStale ? "1" : undefined,
    hideUnavailableReports: state.hideUnavailableReports ? "1" : undefined,
    sort: toRawValue(state.sort),
  });
}
