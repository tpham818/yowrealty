/**
 * Edge-cache policy shared by `proxy.ts` and the Cloudflare documentation.
 *
 * Cloudflare's cache key allow-list is configured in the dashboard (see
 * `docs/CLOUDFLARE.md`), but the origin still needs to say which responses may
 * be cached. Next.js marks pages that read `searchParams` as dynamic, so we
 * emit Cloudflare-specific cache headers instead of weakening the app.
 */

import { filtersToSearchParams, parseFilters } from "@/lib/filters/schema";

/** Locale-prefixed results routes; `/buy` itself only redirects. */
const RESULTS_PATH = /^\/(?:vi|en)\/(?:buy|rent)\/?$/;

const PAGINATION_PARAMS = ["cursor", "trail"] as const;

/**
 * Query parameters whose values are user-controlled and effectively unbounded.
 * Free-text searches and opaque cursors must bypass the edge cache so random
 * query strings cannot flood either the cache or Postgres.
 */
export const UNCACHEABLE_RESULTS_PARAMS = new Set([
  "q",
  "keywords",
  "cursor",
  "trail",
]);

/** Short TTL: listings are tagged/revalidated on writes as well. */
export const CACHEABLE_RESULTS_CACHE_CONTROL =
  "public, max-age=0, s-maxage=60, stale-while-revalidate=30";

export const UNCACHEABLE_RESULTS_CACHE_CONTROL = "no-store";

/** True for the final localized `/buy` or `/rent` route. */
export function isResultsPath(pathname: string): boolean {
  return RESULTS_PATH.test(pathname);
}

/** True when any query parameter makes the URL unsafe to cache at the edge. */
export function hasUnboundedResultsQuery(
  searchParams: URLSearchParams,
): boolean {
  for (const key of searchParams.keys()) {
    if (UNCACHEABLE_RESULTS_PARAMS.has(key)) {
      return true;
    }
  }

  return false;
}

/**
 * Value for `Cloudflare-CDN-Cache-Control`, or `null` for routes where Next.js
 * should keep its own caching behaviour (home, detail, static assets).
 */
export function resultsEdgeCacheControl(url: URL): string | null {
  if (!isResultsPath(url.pathname)) {
    return null;
  }

  return hasUnboundedResultsQuery(url.searchParams)
    ? UNCACHEABLE_RESULTS_CACHE_CONTROL
    : CACHEABLE_RESULTS_CACHE_CONTROL;
}

/**
 * Stable filter query string: only allow-listed parameters survive, values are
 * parsed with the same schema the page uses, and multi-select sets are sorted.
 * Shared by the edge canonicalizer and the client nuqs adapter so a filter
 * change never produces a URL that the edge immediately redirects.
 */
export function canonicalResultsSearchParams(
  searchParams: URLSearchParams,
): URLSearchParams {
  const filters = parseFilters(searchParams);

  // Multi-select values are sets; sort so the same selection always produces
  // one cache key regardless of the order the user clicked them.
  if (filters.types) {
    filters.types = [...filters.types].sort();
  }
  if (filters.amenities) {
    filters.amenities = [...filters.amenities].sort();
  }
  if (filters.views) {
    filters.views = [...filters.views].sort();
  }

  const params = filtersToSearchParams(filters);

  for (const key of PAGINATION_PARAMS) {
    const value = searchParams.get(key);

    if (value) {
      params.set(key, value);
    }
  }

  return params;
}

/**
 * Canonical path + query for a results URL, or `null` for other routes.
 *
 * Returning a value different from the request means the request should be
 * redirected, so arbitrary/duplicate parameters never become cache keys or
 * Postgres queries.
 */
export function canonicalResultsPath(url: URL): string | null {
  if (!isResultsPath(url.pathname)) {
    return null;
  }

  // Never rewrite Next's internal query parameters (`_rsc` prefetch responses,
  // for example); dropping them breaks client navigation.
  for (const key of url.searchParams.keys()) {
    if (key.startsWith("_")) {
      return null;
    }
  }

  const search = canonicalResultsSearchParams(url.searchParams).toString();

  return `${url.pathname}${search ? `?${search}` : ""}`;
}
