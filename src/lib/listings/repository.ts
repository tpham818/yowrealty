import "server-only";

import type { Locale } from "@/i18n/routing";
import { getDb } from "@/lib/db/client";
import { DEFAULT_LOCALE } from "@/lib/filters/apply";
import type {
  District,
  Listing,
  ListingFilters,
  ListingKind,
} from "@/types/listing";

import {
  createDbListingRepository,
  type DbListingRepository,
  type PageOptions,
} from "./db-repository";
import type { ListingPage } from "./pagination";

export type { ListingPage, PageOptions };

/**
 * Listing repository.
 *
 * Every public read goes through Postgres; there is no fixture fallback.
 * Signatures stay async so pages and cards do not depend on the query layer.
 * Tests exercise the same SQL through `createDbListingRepository` with an
 * in-process PGlite database (`@/lib/db/testing`), so they never call this
 * module and never need `DATABASE_URL`.
 */
let cachedDbRepository: DbListingRepository | null = null;

function databaseRepository(): DbListingRepository {
  cachedDbRepository ??= createDbListingRepository(getDb());

  return cachedDbRepository;
}

export async function getListings(
  filters: ListingFilters = {},
  locale: Locale = DEFAULT_LOCALE,
): Promise<Listing[]> {
  return databaseRepository().getListings(filters, locale);
}

export async function getListingsPage(
  filters: ListingFilters = {},
  locale: Locale = DEFAULT_LOCALE,
  options: PageOptions = {},
): Promise<ListingPage> {
  return databaseRepository().getListingsPage(filters, locale, options);
}

export async function getListingBySlug(slug: string): Promise<Listing | null> {
  return databaseRepository().getListingBySlug(slug);
}

export async function getHiddenListingBySlug(
  slug: string,
): Promise<Awaited<ReturnType<DbListingRepository["getHiddenListingBySlug"]>>> {
  return databaseRepository().getHiddenListingBySlug(slug);
}

export async function getSimilarToHidden(
  slug: string,
  limit: number,
): Promise<Listing[]> {
  return databaseRepository().getSimilarToHidden(slug, limit);
}

export async function getFeaturedListings(limit: number): Promise<Listing[]> {
  return databaseRepository().getFeaturedListings(limit);
}

export async function getFeaturedOrNewestListings(
  limit: number,
): Promise<Listing[]> {
  return databaseRepository().getFeaturedOrNewestListings(limit);
}

export async function getSimilarListings(
  listing: Listing,
  limit: number,
): Promise<Listing[]> {
  return databaseRepository().getSimilarListings(listing, limit);
}

export async function getDistricts(): Promise<District[]> {
  return databaseRepository().getDistricts();
}

/** Largest published price for a kind, used to size the price slider. */
export async function getMaxPrice(kind: ListingKind): Promise<number> {
  return databaseRepository().getMaxPrice(kind);
}

/** Slugs for the sitemap; unpublished rows are never returned. */
export async function getPublishedListingSlugs(): Promise<string[]> {
  return databaseRepository().getPublishedListingSlugs();
}

/** Nested unit paths for the sitemap and unit-page prerendering. */
export async function getPublishedUnitPaths(): Promise<
  { slug: string; unitId: string }[]
> {
  return databaseRepository().getPublishedUnitPaths();
}
