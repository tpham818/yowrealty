"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryStates } from "nuqs";
import { useTranslations } from "next-intl";

import { FilterBar } from "@/components/filters/filter-bar";
import { ListingMapLoader } from "@/components/map/listing-map-loader";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";
import {
  filterParsers,
  toListingFilters,
  type FilterQueryState,
} from "@/lib/filters/parsers";
import { serializeFilters } from "@/lib/filters/schema";
import { useIsomorphicLayoutEffect } from "@/lib/hooks/use-isomorphic-layout-effect";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import {
  readScrollPosition,
  writeScrollPosition,
} from "@/lib/search/results-state";
import type { Listing, ListingKind, MapListing } from "@/types/listing";

import { MobileMapSheet } from "./mobile-map-sheet";
import { ResultsView } from "./results-view";
import { SortSelect } from "./sort-select";

export interface ResultsExplorerProps {
  /** One server-paginated page of matching listings. */
  listings: readonly Listing[];
  /** Every match, independent of the list's current page, for map markers. */
  mapListings: readonly MapListing[];
  /** Total matches across all pages, used for the count and map label. */
  total: number;
  kind: ListingKind;
  locale: Locale;
  /** Current date from `getListingsNow()`, used by cards and map popups. */
  now: Date;
  /** Slider upper bound derived from the unfiltered dataset. */
  priceCeiling: number;
  /** Previous/next page links rendered by the server component. */
  pagination?: ReactNode;
}

/**
 * Client shell for server-filtered results.
 *
 * The URL remains the only filter state, but filter changes now navigate to the
 * server component (nuqs `shallow: false`) and Postgres does the search,
 * sorting and pagination. This component only owns transient map selection,
 * hover and scroll restoration.
 */
export function ResultsExplorer({
  listings,
  mapListings,
  total,
  kind,
  locale,
  now,
  priceCeiling,
  pagination,
}: ResultsExplorerProps) {
  const t = useTranslations("filters.results");
  const [state, setState] = useQueryStates(filterParsers, {
    history: "replace",
    scroll: false,
    shallow: false,
  });
  const [listSelectedId, setListSelectedId] = useState<string | null>(null);
  const [mapSelectedId, setMapSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const isDesktop = useMediaQuery("(min-width: 64rem)");

  const filters = useMemo(() => toListingFilters(state), [state]);
  const filterStateKey = useMemo(() => serializeFilters(filters), [filters]);
  const pageStateKey = `${filterStateKey}|${state.cursor ?? ""}|${
    state.trail ?? ""
  }`;
  const results = listings;
  const listStateKey = `results:list:${kind}:${pageStateKey}`;
  const windowStateKey = `results:window:${kind}:${pageStateKey}`;
  const mapStateKey = `results:map:${kind}`;

  // Stable result-set identity for the map's fit-bounds effect. It covers the
  // filters and listing kind but not sort or pagination: sorting only reorders
  // the same markers, and paging changes only the list, not the map.
  const resultKey = useMemo(
    () => `${kind}|${serializeFilters({ ...filters, sort: undefined })}`,
    [filters, kind],
  );

  // A filter or page change can remove a selected/hovered id before the next
  // render. Treat stale ids as empty without calling setState from an effect.
  const pageListingIds = useMemo(
    () => new Set(results.map((listing) => listing.id)),
    [results],
  );
  const mapListingIds = useMemo(
    () => new Set(mapListings.map((listing) => listing.id)),
    [mapListings],
  );
  const selectedListListingId = useMemo(
    () =>
      listSelectedId && pageListingIds.has(listSelectedId)
        ? listSelectedId
        : null,
    [listSelectedId, pageListingIds],
  );
  const selectedMapListingId = useMemo(
    () =>
      mapSelectedId && mapListingIds.has(mapSelectedId) ? mapSelectedId : null,
    [mapSelectedId, mapListingIds],
  );
  const hoveredListingId = useMemo(
    () => (hoveredId && mapListingIds.has(hoveredId) ? hoveredId : null),
    [hoveredId, mapListingIds],
  );

  const clearHoverTimer = useCallback(() => {
    if (hoverTimer.current) {
      clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
  }, []);

  const handleHover = useCallback(
    (id: string | null) => {
      clearHoverTimer();

      if (id) {
        setHoveredId(id);
        return;
      }

      // Short delay so moving between markers/cards does not flicker.
      hoverTimer.current = setTimeout(() => {
        setHoveredId(null);
        hoverTimer.current = null;
      }, 120);
    },
    [clearHoverTimer],
  );

  // Selecting a card also opens its map popup. Selecting a marker only affects
  // the map: it must not highlight or scroll the paginated list.
  const handleListSelect = useCallback((id: string) => {
    setListSelectedId(id);
    setMapSelectedId(id);
  }, []);

  const handleMapSelect = useCallback((id: string | null) => {
    setListSelectedId(null);
    setMapSelectedId(id);
  }, []);

  useEffect(() => clearHoverTimer, [clearHoverTimer]);

  // Returning from a listing restores the list position on desktop and the
  // window position on mobile. Keys include the URL filter/page state, so a new
  // result set starts at the top instead of inheriting a stale offset.
  useIsomorphicLayoutEffect(() => {
    const container = listRef.current;

    if (!container) {
      return;
    }

    container.scrollTop = readScrollPosition(listStateKey) ?? 0;
  }, [isDesktop, listStateKey]);

  useIsomorphicLayoutEffect(() => {
    if (isDesktop) {
      return;
    }

    const saved = readScrollPosition(windowStateKey);

    if (saved === null) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      window.scrollTo(0, saved);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [isDesktop, windowStateKey]);

  const handleListScroll = useCallback(() => {
    const container = listRef.current;

    if (container) {
      writeScrollPosition(listStateKey, container.scrollTop);
    }
  }, [listStateKey]);

  useEffect(() => {
    if (isDesktop) {
      return;
    }

    function handleWindowScroll() {
      writeScrollPosition(windowStateKey, window.scrollY);
    }

    window.addEventListener("scroll", handleWindowScroll, { passive: true });

    return () => window.removeEventListener("scroll", handleWindowScroll);
  }, [isDesktop, windowStateKey]);

  function updateSort(sort: FilterQueryState["sort"]) {
    void setState({ sort, cursor: null, trail: null });
  }

  function clearFilters() {
    void setState(null);
  }

  const map = isDesktop ? (
    <ListingMapLoader
      listings={mapListings}
      locale={locale}
      now={now}
      resultKey={resultKey}
      resultCount={total}
      selectedListingId={selectedMapListingId}
      hoveredListingId={hoveredListingId}
      onHoverChange={handleHover}
      onSelect={handleMapSelect}
      persistKey={mapStateKey}
    />
  ) : undefined;

  return (
    <>
      <FilterBar kind={kind} locale={locale} priceCeiling={priceCeiling} />
      <ResultsView
        locale={locale}
        kind={kind}
        results={results}
        now={now}
        total={total}
        map={map}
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
        mobileMap={
          <MobileMapSheet
            listings={mapListings}
            locale={locale}
            now={now}
            resultKey={resultKey}
            resultCount={total}
            selectedListingId={selectedMapListingId}
            hoveredListingId={hoveredListingId}
            onHoverChange={handleHover}
            onSelect={handleMapSelect}
            persistKey={mapStateKey}
          />
        }
        pagination={pagination}
        selectedListingId={selectedListListingId}
        hoveredListingId={hoveredListingId}
        onListingHover={handleHover}
        onListingSelect={handleListSelect}
        listRef={listRef}
        onListScroll={handleListScroll}
      />
    </>
  );
}
