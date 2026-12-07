import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import type { Locale } from "@/i18n/routing";
import type {
  Listing,
  ListingFilters,
  ListingKind,
  MapListing,
} from "@/types/listing";

import { LISTINGS_TAG, listingTag } from "./cache";
import { toMapListing } from "./map-listing";
import type { ListingPage, PageOptions } from "./repository";
import {
  getFeaturedOrNewestListings,
  getHiddenListingBySlug,
  getListingBySlug,
  getListings,
  getListingsPage,
  getMaxPrice,
  getPublishedListingSlugs,
  getPublishedUnitPaths,
  getSimilarListings,
  getSimilarToHidden,
} from "./repository";

/**
 * Cached read wrappers.
 *
 * Results are cached per filter tuple for a minute (stale-while-revalidate:
 * 30s stale, 60s revalidate) and tagged so a publish/unpublish can invalidate
 * every affected route. Short-lived caches are excluded from prerenders, so
 * the results page streams fresh data into its Suspense shell.
 */
const FILTER_CACHE_LIFE = {
  stale: 30,
  revalidate: 60,
  expire: 300,
} as const;

export async function getListingsPageCached(
  filters: ListingFilters,
  locale: Locale,
  options: PageOptions = {},
): Promise<ListingPage> {
  "use cache";
  cacheLife(FILTER_CACHE_LIFE);
  cacheTag(LISTINGS_TAG);

  return getListingsPage(filters, locale, options);
}

/**
 * Every listing matching the filters, for map markers and popups. The results
 * list is paginated, but the map is not: it keeps all matches in view and the
 * projection strips the fields a marker or popup never reads.
 */
export async function getMapListingsCached(
  filters: ListingFilters,
  locale: Locale,
): Promise<MapListing[]> {
  "use cache";
  cacheLife(FILTER_CACHE_LIFE);
  cacheTag(LISTINGS_TAG);

  const listings = await getListings(filters, locale);

  return listings.map(toMapListing);
}

export async function getListingBySlugCached(
  slug: string,
): Promise<Listing | null> {
  "use cache";
  cacheLife(FILTER_CACHE_LIFE);
  cacheTag(LISTINGS_TAG, listingTag(slug));

  return getListingBySlug(slug);
}

export async function getHiddenListingBySlugCached(
  slug: string,
): Promise<Awaited<ReturnType<typeof getHiddenListingBySlug>>> {
  "use cache";
  cacheLife(FILTER_CACHE_LIFE);
  cacheTag(LISTINGS_TAG, listingTag(slug));

  return getHiddenListingBySlug(slug);
}

export async function getSimilarToHiddenCached(
  slug: string,
  limit: number,
): Promise<Listing[]> {
  "use cache";
  cacheLife(FILTER_CACHE_LIFE);
  cacheTag(LISTINGS_TAG, listingTag(slug));

  return getSimilarToHidden(slug, limit);
}

export async function getFeaturedOrNewestListingsCached(
  limit: number,
): Promise<Listing[]> {
  "use cache";
  cacheLife(FILTER_CACHE_LIFE);
  cacheTag(LISTINGS_TAG);

  return getFeaturedOrNewestListings(limit);
}

export async function getSimilarListingsCached(
  listing: Listing,
  limit: number,
): Promise<Listing[]> {
  "use cache";
  cacheLife(FILTER_CACHE_LIFE);
  cacheTag(LISTINGS_TAG, listingTag(listing.slug));

  return getSimilarListings(listing, limit);
}

/** Upper price bound for the slider; changes only when listings are written. */
export async function getMaxPriceCached(kind: ListingKind): Promise<number> {
  "use cache";
  cacheLife(FILTER_CACHE_LIFE);
  cacheTag(LISTINGS_TAG);

  return getMaxPrice(kind);
}

export async function getPublishedListingSlugsCached(): Promise<string[]> {
  "use cache";
  cacheLife(FILTER_CACHE_LIFE);
  cacheTag(LISTINGS_TAG);

  return getPublishedListingSlugs();
}

export async function getPublishedUnitPathsCached(): Promise<
  { slug: string; unitId: string }[]
> {
  "use cache";
  cacheLife(FILTER_CACHE_LIFE);
  cacheTag(LISTINGS_TAG);

  return getPublishedUnitPaths();
}

/**
 * Current date for "Mới" / "New" badges.
 *
 * Cache Components rejects a raw clock read during prerender, and badge
 * accuracy only needs day-level precision. One cached value serves every
 * request for an hour, then refreshes.
 */
const CLOCK_CACHE_LIFE = {
  stale: 60,
  revalidate: 3_600,
  expire: 86_400,
} as const;

export async function getListingsNow(): Promise<Date> {
  "use cache";
  cacheLife(CLOCK_CACHE_LIFE);

  return new Date();
}
