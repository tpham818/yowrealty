import type { Listing, ListingSummary } from "@/types/listing";

/**
 * Numeric ranges for a listing.
 *
 * Single listings have min = max. Buildings derive every range from their
 * available units, so cards, filters, sorting and map pills never branch on
 * `listingType`. When every unit is sold or rented, the ranges fall back to all
 * units so the building still renders a meaningful price/area.
 *
 * @throws if a building has no units (data invariant violation).
 */
export function getListingSummary(listing: Listing): ListingSummary {
  if (listing.listingType === "single") {
    return {
      minPriceVnd: listing.priceVnd,
      maxPriceVnd: listing.priceVnd,
      minAreaM2: listing.areaM2,
      maxAreaM2: listing.areaM2,
      minBeds: listing.beds,
      maxBeds: listing.beds,
      minBaths: listing.baths,
      maxBaths: listing.baths,
    };
  }

  if (listing.units.length === 0) {
    throw new Error(`Building listing "${listing.slug}" has no units.`);
  }

  const available = listing.units.filter((unit) => unit.status === "available");
  const units = available.length > 0 ? available : listing.units;
  const [first, ...rest] = units;

  if (!first) {
    throw new Error(`Building listing "${listing.slug}" has no units.`);
  }

  const summary: ListingSummary = {
    minPriceVnd: first.priceVnd,
    maxPriceVnd: first.priceVnd,
    minAreaM2: first.areaM2,
    maxAreaM2: first.areaM2,
    minBeds: first.beds,
    maxBeds: first.beds,
    minBaths: first.baths,
    maxBaths: first.baths,
    unitsAvailable: available.length,
  };

  for (const unit of rest) {
    summary.minPriceVnd = Math.min(summary.minPriceVnd, unit.priceVnd);
    summary.maxPriceVnd = Math.max(summary.maxPriceVnd, unit.priceVnd);
    summary.minAreaM2 = Math.min(summary.minAreaM2, unit.areaM2);
    summary.maxAreaM2 = Math.max(summary.maxAreaM2, unit.areaM2);
    summary.minBeds = Math.min(summary.minBeds, unit.beds);
    summary.maxBeds = Math.max(summary.maxBeds, unit.beds);
    summary.minBaths = Math.min(summary.minBaths, unit.baths);
    summary.maxBaths = Math.max(summary.maxBaths, unit.baths);
  }

  return summary;
}
