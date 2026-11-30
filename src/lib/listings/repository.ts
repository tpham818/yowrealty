import type { Locale } from "@/i18n/routing";
import { DISTRICTS } from "@/lib/data/districts";
import { ALL_LISTINGS } from "@/lib/data/listings";
import {
  applyFilters,
  compareListings,
  DEFAULT_LOCALE,
} from "@/lib/filters/apply";
import type { District, Listing, ListingFilters } from "@/types/listing";

import { getListingSummary } from "./summary";

/**
 * Listing repository.
 *
 * Signatures are async even though fixtures are local, so replacing the data
 * source with an API or database later (YOW-0007 scale threshold) does not
 * change call sites or UI code.
 */

/**
 * Apply every parsed filter and sort. Returns a new array; fixtures are never
 * mutated.
 *
 * `locale` is not part of the URL filter object, so callers pass it separately
 * (defaults to VI) purely for query matching.
 */
export async function getListings(
  filters: ListingFilters = {},
  locale: Locale = DEFAULT_LOCALE,
): Promise<Listing[]> {
  return applyFilters(ALL_LISTINGS, filters, locale);
}

export async function getListingBySlug(slug: string): Promise<Listing | null> {
  return ALL_LISTINGS.find((listing) => listing.slug === slug) ?? null;
}

export async function getFeaturedListings(limit: number): Promise<Listing[]> {
  if (limit <= 0) {
    return [];
  }

  return ALL_LISTINGS.filter((listing) => listing.featured)
    .sort(compareListings("recommended"))
    .slice(0, limit);
}

/**
 * Featured listings for the home page, topped up with the newest listings
 * when fewer than `limit` are marked featured so the row is always full.
 */
export async function getFeaturedOrNewestListings(
  limit: number,
): Promise<Listing[]> {
  if (limit <= 0) {
    return [];
  }

  const featured = await getFeaturedListings(limit);

  if (featured.length >= limit) {
    return featured;
  }

  const featuredIds = new Set(featured.map((listing) => listing.id));
  const newest = ALL_LISTINGS.filter((listing) => !featuredIds.has(listing.id))
    .sort(compareListings("newest"))
    .slice(0, limit - featured.length);

  return [...featured, ...newest];
}

/**
 * Related listings of the same kind, ranked by shared district, then shared
 * property type, then featured status and closeness in price.
 */
export async function getSimilarListings(
  listing: Listing,
  limit: number,
): Promise<Listing[]> {
  if (limit <= 0) {
    return [];
  }

  const summary = getListingSummary(listing);
  const midpoint = (summary.minPriceVnd + summary.maxPriceVnd) / 2;
  const candidates = ALL_LISTINGS.filter(
    (candidate) =>
      candidate.slug !== listing.slug && candidate.kind === listing.kind,
  );

  return candidates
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
        a.listing.slug.localeCompare(b.listing.slug),
    )
    .slice(0, limit)
    .map((candidate) => candidate.listing);
}

export async function getDistricts(): Promise<District[]> {
  return DISTRICTS;
}
