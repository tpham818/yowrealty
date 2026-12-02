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
import { usePrefersReducedMotion } from "@/lib/hooks/use-prefers-reduced-motion";
import {
  readScrollPosition,
  writeScrollPosition,
} from "@/lib/search/results-state";
import type { Listing, ListingKind } from "@/types/listing";

import { MobileMapSheet } from "./mobile-map-sheet";
import { ResultsView } from "./results-view";
import { SortSelect } from "./sort-select";

export interface ResultsExplorerProps {
  /** One server-paginated page of matching listings. */
  listings: readonly Listing[];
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
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();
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

  // Stable filter identity for the map's fit-bounds effect. Sorting changes
  // the array order but not this key, so it never refits.
  const resultKey = useMemo(
    () =>
      results
        .map((listing) => listing.id)
        .sort()
        .join("|"),
    [results],
  );

  // A filter can remove the selected/hovered listing before the next render.
  // Treat stale ids as empty without calling setState from an effect.
  const selectedListingId = useMemo(
    () =>
      selectedId && results.some((listing) => listing.id === selectedId)
        ? selectedId
        : null,
    [results, selectedId],
  );
  const hoveredListingId = useMemo(
    () =>
      hoveredId && results.some((listing) => listing.id === hoveredId)
        ? hoveredId
        : null,
    [hoveredId, results],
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

  const handleSelect = useCallback((id: string | null) => {
    setSelectedId(id);
  }, []);

  useEffect(() => clearHoverTimer, [clearHoverTimer]);

  // Marker selection scrolls the matching card into view. Card clicks land on
  // an already-visible card, so this is a no-op there.
  useEffect(() => {
    if (!selectedListingId) {
      return;
    }

    const card = document.querySelector<HTMLElement>(
      `[data-listing-id="${selectedListingId}"]`,
    );

    card?.scrollIntoView({
      block: "nearest",
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }, [reducedMotion, selectedListingId]);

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
      listings={results}
      locale={locale}
      now={now}
      resultKey={resultKey}
      resultCount={total}
      selectedListingId={selectedListingId}
      hoveredListingId={hoveredListingId}
      onHoverChange={handleHover}
      onSelect={handleSelect}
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
            listings={results}
            locale={locale}
            now={now}
            resultKey={resultKey}
            resultCount={total}
            selectedListingId={selectedListingId}
            hoveredListingId={hoveredListingId}
            onHoverChange={handleHover}
            onSelect={handleSelect}
            persistKey={mapStateKey}
          />
        }
        pagination={pagination}
        selectedListingId={selectedListingId}
        hoveredListingId={hoveredListingId}
        onListingHover={handleHover}
        onListingSelect={handleSelect}
        listRef={listRef}
        onListScroll={handleListScroll}
      />
    </>
  );
}
