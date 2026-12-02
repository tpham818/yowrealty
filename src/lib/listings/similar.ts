import type { Listing } from "@/types/listing";

import { compareSlugs } from "./slug";
import { getListingSummary } from "./summary";

/**
 * Rank related listings of the same kind by shared district, then shared
 * property type, then featured status, then closeness in price.
 *
 * Kept as the expected-output ranking for the parity suite; the Postgres
 * repository mirrors these rules in SQL.
 */
export function rankSimilarListings(
  listing: Listing,
  candidates: readonly Listing[],
  limit: number,
): Listing[] {
  if (limit <= 0) {
    return [];
  }

  const summary = getListingSummary(listing);
  const midpoint = (summary.minPriceVnd + summary.maxPriceVnd) / 2;

  return candidates
    .filter(
      (candidate) =>
        candidate.slug !== listing.slug && candidate.kind === listing.kind,
    )
    .map((candidate) => {
      const candidateSummary = getListingSummary(candidate);
      const candidateMidpoint =
        (candidateSummary.minPriceVnd + candidateSummary.maxPriceVnd) / 2;
      let score = 0;

      if (candidate.address.district === listing.address.district) {
        score += 4;
      }

      if (candidate.propertyType === listing.propertyType) {
        score += 2;
      }

      if (candidate.featured) {
        score += 1;
      }

      return {
        listing: candidate,
        score,
        priceDistance: Math.abs(candidateMidpoint - midpoint) / midpoint,
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.priceDistance - b.priceDistance ||
        compareSlugs(a.listing.slug, b.listing.slug),
    )
    .slice(0, limit)
    .map((candidate) => candidate.listing);
}
