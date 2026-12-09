"use client";

import { useCallback } from "react";
import { useQueryStates } from "nuqs";

import type { Locale } from "@/i18n/routing";
import { countModalFilters } from "@/lib/filters/active-count";
import {
  filterParsers,
  toListingFilters,
  type FilterQueryState,
} from "@/lib/filters/parsers";
import type { ListingKind } from "@/types/listing";

import { AllFiltersTrigger } from "./all-filters-trigger";
import { BedsBathsFilter } from "./beds-baths-filter";
import { ListingKindSelect } from "./listing-kind-select";
import { PriceFilter } from "./price-filter";
import { PropertyTypeFilter } from "./property-type-filter";
import { SearchInput } from "./search-input";

export interface FilterBarProps {
  kind: ListingKind;
  locale: Locale;
  priceCeiling: number;
}

/**
 * Sticky quick-filter bar. Every control writes the URL with nuqs
 * (`shallow: false`), so each change re-renders the server component and
 * Postgres runs the filter, sort and page query. This component only owns the
 * controls and their draft state.
 */
export function FilterBar({ kind, locale, priceCeiling }: FilterBarProps) {
  const [state, setState] = useQueryStates(filterParsers, {
    history: "replace",
    scroll: false,
    // Filters change the server query, so navigation must render the server
    // component instead of only rewriting the URL.
    shallow: false,
  });
  const filters = toListingFilters(state);

  const update = useCallback(
    (values: Partial<FilterQueryState>) => {
      void setState({ ...values, cursor: null, trail: null });
    },
    [setState],
  );

  return (
    <div className="sticky top-(--header-h) z-30 border-b border-border bg-card lg:h-(--filterbar-h)">
      <div className="mx-auto flex w-full max-w-page flex-col gap-2 px-4 py-3 sm:px-6 lg:h-full lg:flex-row lg:items-center lg:gap-2 lg:px-8 lg:py-0">
        <SearchInput
          value={filters.q}
          onChange={(q) => update({ q })}
          className="w-full shrink-0 sm:w-full lg:w-[340px]"
        />
        <div className="flex min-w-0 [scrollbar-width:none] flex-wrap items-center gap-2 lg:flex-1 lg:flex-nowrap lg:overflow-x-auto lg:overscroll-x-contain [&::-webkit-scrollbar]:hidden">
          <ListingKindSelect kind={kind} filters={filters} locale={locale} />
          <PriceFilter
            kind={kind}
            locale={locale}
            minPrice={filters.minPrice}
            maxPrice={filters.maxPrice}
            priceCeiling={priceCeiling}
            onChange={update}
          />
          <BedsBathsFilter
            locale={locale}
            beds={filters.beds}
            baths={filters.baths}
            onChange={update}
          />
          <PropertyTypeFilter
            types={filters.types}
            onChange={(types) => update({ types })}
          />
          <AllFiltersTrigger
            count={countModalFilters(filters)}
            locale={locale}
            filters={filters}
            onApply={update}
          />
        </div>
      </div>
    </div>
  );
}
