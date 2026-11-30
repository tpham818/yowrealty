"use client";

import { useQueryStates } from "nuqs";
import { useTranslations } from "next-intl";

import { FilterBar } from "@/components/filters/filter-bar";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";
import { applyFilters } from "@/lib/filters/apply";
import {
  filterParsers,
  toListingFilters,
  type FilterQueryState,
} from "@/lib/filters/schema";
import type { Listing, ListingKind } from "@/types/listing";

import { MobileMapSheet } from "./mobile-map-sheet";
import { ResultsView } from "./results-view";
import { SortSelect } from "./sort-select";

export interface ResultsExplorerProps {
  listings: readonly Listing[];
  kind: ListingKind;
  locale: Locale;
}

/**
 * Browser-side results explorer: the URL is the only filter state, and every
 * change filters the listings already on the page without a server round trip.
 */
export function ResultsExplorer({
  listings,
  kind,
  locale,
}: ResultsExplorerProps) {
  const t = useTranslations("filters.results");
  const [state, setState] = useQueryStates(filterParsers, {
    history: "replace",
    scroll: false,
  });

  const filters = toListingFilters(state);
  const results = applyFilters(listings, { ...filters, kind }, locale);

  function updateSort(sort: FilterQueryState["sort"]) {
    void setState({ sort });
  }

  function clearFilters() {
    void setState(null);
  }

  return (
    <>
      <FilterBar kind={kind} locale={locale} />
      <ResultsView
        locale={locale}
        kind={kind}
        results={results}
        sort={
          <SortSelect
            value={filters.sort ?? "recommended"}
            onChange={updateSort}
          />
        }
        emptyAction={
          <Button type="button" variant="outline" onClick={clearFilters}>
            {t("clear")}
          </Button>
        }
        mobileMap={<MobileMapSheet />}
      />
    </>
  );
}
