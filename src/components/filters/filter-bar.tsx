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
    <div className="sticky top-(--header-h) z-30 h-(--filterbar-h) border-b border-border bg-card">
      <div className="mx-auto flex h-full w-full max-w-page [scrollbar-width:none] items-center gap-2 overflow-x-auto overscroll-x-contain px-4 sm:px-6 lg:px-8 [&::-webkit-scrollbar]:hidden">
        <SearchInput value={filters.q} onChange={(q) => update({ q })} />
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
  );
}
