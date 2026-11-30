import type { Listing, ListingSummary } from "@/types/listing";

/**
 * Numeric ranges for a listing.
 *
 * Single listings have min = max. Buildings derive every range from their
 * floor plans, so cards, filters, sorting and map pills never branch on
 * `listingType`.
 *
 * @throws if a building has no floor plans (data invariant violation).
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

  const [first, ...rest] = listing.floorPlans;

  if (!first) {
    throw new Error(`Building listing "${listing.slug}" has no floor plans.`);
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
    unitsAvailable: listing.unitsAvailable,
  };

  for (const plan of rest) {
    summary.minPriceVnd = Math.min(summary.minPriceVnd, plan.priceVnd);
    summary.maxPriceVnd = Math.max(summary.maxPriceVnd, plan.priceVnd);
    summary.minAreaM2 = Math.min(summary.minAreaM2, plan.areaM2);
    summary.maxAreaM2 = Math.max(summary.maxAreaM2, plan.areaM2);
    summary.minBeds = Math.min(summary.minBeds, plan.beds);
    summary.maxBeds = Math.max(summary.maxBeds, plan.beds);
    summary.minBaths = Math.min(summary.minBaths, plan.baths);
    summary.maxBaths = Math.max(summary.maxBaths, plan.baths);
  }

  return summary;
}
