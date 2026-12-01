import type { Locale } from "@/i18n/routing";
import { DISTRICTS } from "@/lib/data/districts";
import { ALL_LISTINGS } from "@/lib/data/listings";
import {
  applyFilters,
  compareListings,
  DEFAULT_LOCALE,
} from "@/lib/filters/apply";
import type {
  District,
  Listing,
  ListingFilters,
  ListingKind,
} from "@/types/listing";

import {
  decodeCursor,
  encodeCursor,
  RESULTS_PAGE_SIZE,
  type ListingCursor,
  type ListingPage,
} from "./pagination";
import { rankSimilarListings } from "./similar";
import { getListingSummary } from "./summary";

/**
 * Fixture-backed repository retained as a rollback path (YOW-0013) and for
 * tests. It is selected only when `LISTINGS_DATA_SOURCE=fixtures` or when no
 * `DATABASE_URL` is configured. UI code must still go through
 * `@/lib/listings/repository`.
 */

function cursorFor(listing: Listing): ListingCursor {
  const summary = getListingSummary(listing);

  return {
    f: Boolean(listing.featured),
    t: new Date(`${listing.listedAt}T00:00:00.000Z`).getTime(),
    p: summary.minPriceVnd,
    x: summary.maxPriceVnd,
    s: listing.slug,
  };
}

export async function getListings(
  filters: ListingFilters = {},
  locale: Locale = DEFAULT_LOCALE,
): Promise<Listing[]> {
  return applyFilters(ALL_LISTINGS, filters, locale);
}

export async function getListingsPage(
  filters: ListingFilters = {},
  locale: Locale = DEFAULT_LOCALE,
  options: { cursor?: string | null; limit?: number } = {},
): Promise<ListingPage> {
  const limit = options.limit ?? RESULTS_PAGE_SIZE;
  const sorted = applyFilters(ALL_LISTINGS, filters, locale);
  const cursor = decodeCursor(options.cursor ?? undefined);
  const startIndex = cursor
    ? sorted.findIndex((listing) => listing.slug === cursor.s) + 1
    : 0;
  const start = startIndex > 0 ? startIndex : 0;
  const listings = sorted.slice(start, start + limit);
  const last = listings.at(-1);

  return {
    listings,
    total: sorted.length,
    pageSize: limit,
    nextCursor:
      start + limit < sorted.length && last
        ? encodeCursor(cursorFor(last))
        : null,
  };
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

export async function getSimilarListings(
  listing: Listing,
  limit: number,
): Promise<Listing[]> {
  return rankSimilarListings(listing, ALL_LISTINGS, limit);
}

export async function getDistricts(): Promise<District[]> {
  return DISTRICTS;
}

export async function getMaxPrice(kind: ListingKind): Promise<number> {
  let max = 0;

  for (const listing of ALL_LISTINGS) {
    if (listing.kind !== kind) {
      continue;
    }

    max = Math.max(max, getListingSummary(listing).maxPriceVnd);
  }

  return max;
}

export async function getPublishedListingSlugs(): Promise<string[]> {
  return ALL_LISTINGS.map((listing) => listing.slug);
}

export async function getPublishedUnitPaths(): Promise<
  { slug: string; unitId: string }[]
> {
  return ALL_LISTINGS.flatMap((listing) =>
    listing.listingType === "building"
      ? listing.units.map((unit) => ({
          slug: listing.slug,
          unitId: unit.id,
        }))
      : [],
  );
}
