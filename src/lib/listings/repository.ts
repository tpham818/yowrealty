import "server-only";

import type { Locale } from "@/i18n/routing";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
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
import * as fixtures from "./fixture-repository";
import type { ListingPage } from "./pagination";

export type { ListingPage, PageOptions };

/**
 * Listing repository.
 *
 * Signatures stay async so pages and cards do not care whether data comes from
 * Postgres or the fixture rollback path.
 *
 * Source selection:
 * - `LISTINGS_DATA_SOURCE=database` always uses Postgres (build fails if the
 *   connection string is missing).
 * - `LISTINGS_DATA_SOURCE=fixtures` always uses fixtures (rollback path).
 * - Unset: Postgres when `DATABASE_URL` is configured, otherwise fixtures so
 *   tests and a no-env local build still work.
 */
const SOURCE = process.env.LISTINGS_DATA_SOURCE?.trim().toLowerCase();
const USE_DATABASE =
  SOURCE === "database" || (SOURCE !== "fixtures" && isDatabaseConfigured());

let cachedDbRepository: DbListingRepository | null = null;

function databaseRepository(): DbListingRepository {
  cachedDbRepository ??= createDbListingRepository(getDb());

  return cachedDbRepository;
}

export async function getListings(
  filters: ListingFilters = {},
  locale: Locale = DEFAULT_LOCALE,
): Promise<Listing[]> {
  return USE_DATABASE
    ? databaseRepository().getListings(filters, locale)
    : fixtures.getListings(filters, locale);
}

export async function getListingsPage(
  filters: ListingFilters = {},
  locale: Locale = DEFAULT_LOCALE,
  options: PageOptions = {},
): Promise<ListingPage> {
  return USE_DATABASE
    ? databaseRepository().getListingsPage(filters, locale, options)
    : fixtures.getListingsPage(filters, locale, options);
}

export async function getListingBySlug(slug: string): Promise<Listing | null> {
  return USE_DATABASE
    ? databaseRepository().getListingBySlug(slug)
    : fixtures.getListingBySlug(slug);
}

export async function getFeaturedListings(limit: number): Promise<Listing[]> {
  return USE_DATABASE
    ? databaseRepository().getFeaturedListings(limit)
    : fixtures.getFeaturedListings(limit);
}

export async function getFeaturedOrNewestListings(
  limit: number,
): Promise<Listing[]> {
  return USE_DATABASE
    ? databaseRepository().getFeaturedOrNewestListings(limit)
    : fixtures.getFeaturedOrNewestListings(limit);
}

export async function getSimilarListings(
  listing: Listing,
  limit: number,
): Promise<Listing[]> {
  return USE_DATABASE
    ? databaseRepository().getSimilarListings(listing, limit)
    : fixtures.getSimilarListings(listing, limit);
}

export async function getDistricts(): Promise<District[]> {
  return USE_DATABASE
    ? databaseRepository().getDistricts()
    : fixtures.getDistricts();
}

/** Largest published price for a kind, used to size the price slider. */
export async function getMaxPrice(kind: ListingKind): Promise<number> {
  return USE_DATABASE
    ? databaseRepository().getMaxPrice(kind)
    : fixtures.getMaxPrice(kind);
}

/** Slugs for the sitemap; unpublished rows are never returned. */
export async function getPublishedListingSlugs(): Promise<string[]> {
  return USE_DATABASE
    ? databaseRepository().getPublishedListingSlugs()
    : fixtures.getPublishedListingSlugs();
}

/** Nested unit paths for the sitemap and unit-page prerendering. */
export async function getPublishedUnitPaths(): Promise<
  { slug: string; unitId: string }[]
> {
  return USE_DATABASE
    ? databaseRepository().getPublishedUnitPaths()
    : fixtures.getPublishedUnitPaths();
}
