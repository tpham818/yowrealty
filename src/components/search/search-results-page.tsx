import { Suspense } from "react";

import type { Locale } from "@/i18n/routing";
import { filtersToSearchParams, parseFilters } from "@/lib/filters/schema";
import { getPriceCeilingFromMax } from "@/lib/filters/price-range";
import {
  currentPageNumber,
  encodeCursorStack,
  parsePagination,
  pushCursorTrail,
  RESULTS_PAGE_SIZE,
} from "@/lib/listings/pagination";
import {
  getListingsNow,
  getListingsPageCached,
  getMapListingsCached,
  getMaxPriceCached,
} from "@/lib/listings/queries";
import type { ListingFilters, ListingKind } from "@/types/listing";

import { ResultsExplorer } from "./results-explorer";
import { ResultsLoading } from "./results-loading";
import { ResultsPagination } from "./results-pagination";

type SearchParams = Record<string, string | string[] | undefined>;

export interface SearchResultsPageProps {
  kind: ListingKind;
  locale: Locale;
  /** Resolved inside the Suspense boundary: reading it is a runtime API. */
  searchParams: Promise<SearchParams>;
}

/**
 * Server results route shell.
 *
 * `searchParams` is awaited inside `<Suspense>` so the route keeps a static
 * shell and streams the filtered page. Postgres performs filtering, sorting and
 * keyset pagination; the client explorer only handles map interaction and URL
 * updates.
 */
export function SearchResultsPage({
  kind,
  locale,
  searchParams,
}: SearchResultsPageProps) {
  return (
    <Suspense fallback={<ResultsLoading />}>
      <ResultsData kind={kind} locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}

function rawValue(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;

  return raw?.trim() || null;
}

function resultsHref(
  kind: ListingKind,
  filters: ListingFilters,
  cursor: string | null,
  trail: readonly string[],
): string {
  const params = filtersToSearchParams(filters);

  if (cursor) {
    params.set("cursor", cursor);
  }

  if (trail.length > 0) {
    params.set("trail", encodeCursorStack(trail));
  }

  const search = params.toString();
  const path = kind === "sale" ? "/buy" : "/rent";

  return search ? `${path}?${search}` : path;
}

async function ResultsData({
  kind,
  locale,
  searchParams,
}: SearchResultsPageProps) {
  const params = await searchParams;
  const filters = parseFilters(params);
  const pagination = parsePagination(params);
  const currentCursor = pagination.cursor ? rawValue(params.cursor) : null;
  const [page, mapListings, maxPrice, now] = await Promise.all([
    getListingsPageCached({ ...filters, kind }, locale, {
      cursor: currentCursor,
      limit: RESULTS_PAGE_SIZE,
    }),
    // The map shows every match, independent of the list's cursor. Sort order
    // is irrelevant for markers, so leave it out to avoid extra cache entries.
    getMapListingsCached({ ...filters, kind, sort: undefined }, locale),
    getMaxPriceCached(kind),
    getListingsNow(),
  ]);
  const priceCeiling = getPriceCeilingFromMax(maxPrice, locale, kind);
  const totalPages = Math.max(1, Math.ceil(page.total / page.pageSize));
  const pageNumber = Math.min(
    currentPageNumber(pagination.trail, currentCursor),
    totalPages,
  );
  const nextHref = page.nextCursor
    ? resultsHref(
        kind,
        filters,
        page.nextCursor,
        pushCursorTrail(pagination.trail, currentCursor),
      )
    : null;
  // The trail only holds cursors for pages before the current one. The first
  // page has no cursor at all; every other page can step back, even page 2,
  // whose trail is still empty.
  const previousHref = currentCursor
    ? resultsHref(
        kind,
        filters,
        pagination.trail.at(-1) ?? null,
        pagination.trail.slice(0, -1),
      )
    : null;

  return (
    <ResultsExplorer
      listings={page.listings}
      mapListings={mapListings}
      total={page.total}
      kind={kind}
      locale={locale}
      now={now}
      priceCeiling={priceCeiling}
      pagination={
        <ResultsPagination
          locale={locale}
          page={pageNumber}
          totalPages={totalPages}
          previousHref={previousHref}
          nextHref={nextHref}
        />
      }
    />
  );
}
