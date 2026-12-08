import type { ListingFilters } from "@/types/listing";

/**
 * Number of "All filters" modal groups with a value. Types, price, beds, baths
 * and search are visible in the bar and are intentionally excluded.
 */
export function countModalFilters(filters: ListingFilters): number {
  let count = 0;

  if (filters.amenities?.length) count += 1;
  if (filters.views?.length) count += 1;
  if (filters.minArea !== undefined || filters.maxArea !== undefined) {
    count += 1;
  }
  if (filters.keywords) count += 1;
  if (filters.hideFake) count += 1;
  if (filters.hideStale) count += 1;
  if (filters.hideUnavailableReports) count += 1;

  return count;
}
