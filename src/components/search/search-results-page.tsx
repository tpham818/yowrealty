import { Suspense } from "react";

import { FilterBarFallback } from "@/components/filters/filter-bar-fallback";
import type { Locale } from "@/i18n/routing";
import { getListings } from "@/lib/listings/repository";
import type { ListingKind } from "@/types/listing";

import { ResultsExplorer } from "./results-explorer";
import { ResultsView } from "./results-view";

/**
 * Static results route shell.
 *
 * The server loads the full dataset for the route's kind at build time. The
 * client explorer reads filters from the URL and filters locally, so the HTML
 * is identical for every query string and safe to cache at the edge.
 */
export async function SearchResultsPage({
  kind,
  locale,
}: {
  kind: ListingKind;
  locale: Locale;
}) {
  const listings = await getListings({ kind });

  return (
    <Suspense
      fallback={
        <>
          <FilterBarFallback />
          <ResultsView locale={locale} kind={kind} results={listings} />
        </>
      }
    >
      <ResultsExplorer listings={listings} kind={kind} locale={locale} />
    </Suspense>
  );
}
