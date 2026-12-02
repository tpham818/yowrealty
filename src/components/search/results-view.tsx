import type { ReactNode, Ref, UIEventHandler } from "react";
import { SearchXIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { MapSkeleton } from "@/components/map/map-skeleton";
import { ListingCard } from "@/components/listings/listing-card";
import type { Locale } from "@/i18n/routing";
import type { Listing, ListingKind } from "@/types/listing";

export interface ResultsViewProps {
  locale: Locale;
  kind: ListingKind;
  results: readonly Listing[];
  /** Current date from `getListingsNow()`, used by the cards' newness badges. */
  now: Date;
  /** Total matches across all pages; defaults to the visible page size. */
  total?: number;
  /** Previous/next page links; omitted on the first/only page. */
  pagination?: ReactNode;
  /** Map node supplied by the client explorer; a skeleton in the fallback. */
  map?: ReactNode;
  /** Sort control supplied by the client explorer; omitted in the fallback. */
  sort?: ReactNode;
  /** Clear-filters action supplied by the client explorer. */
  emptyAction?: ReactNode;
  /** Mobile map trigger/sheet; omitted in the fallback. */
  mobileMap?: ReactNode;
  selectedListingId?: string | null;
  hoveredListingId?: string | null;
  onListingHover?: (id: string | null) => void;
  onListingSelect?: (id: string) => void;
  /** Results list scroll container, used to restore browsing position. */
  listRef?: Ref<HTMLDivElement>;
  onListScroll?: UIEventHandler<HTMLDivElement>;
}

/**
 * Presentational 60/40 map + results layout. The server fallback and the
 * hydrated client explorer share it so the prerendered HTML and the filtered
 * view keep the same structure.
 */
export function ResultsView({
  locale,
  kind,
  results,
  now,
  total = results.length,
  pagination,
  map,
  sort,
  emptyAction,
  mobileMap,
  selectedListingId,
  hoveredListingId,
  onListingHover,
  onListingSelect,
  listRef,
  onListScroll,
}: ResultsViewProps) {
  const t = useTranslations("filters.results");
  const title = t(kind === "sale" ? "title.sale" : "title.rent");
  const count = t(kind === "sale" ? "count.sale" : "count.rent", {
    count: total,
  });

  return (
    <div className="flex flex-col lg:h-[calc(100dvh-var(--header-h)-var(--filterbar-h))] lg:flex-row lg:overflow-hidden">
      <div className="hidden lg:block lg:h-full lg:w-1/2 lg:border-r lg:border-border">
        {map ?? <MapSkeleton />}
      </div>

      <section
        aria-labelledby="results-heading"
        className="flex min-w-0 flex-col bg-background lg:h-full lg:w-1/2 lg:overflow-hidden"
      >
        <header className="border-b border-border bg-card px-4 py-3 sm:px-6">
          <h1
            id="results-heading"
            className="font-display text-title leading-tight font-semibold text-ink"
          >
            {title}
          </h1>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <p
              aria-live="polite"
              className="text-sm text-muted-foreground tabular-nums"
            >
              {count}
            </p>
            {sort}
          </div>
        </header>

        <div
          ref={listRef}
          onScroll={onListScroll}
          className="flex-1 pb-24 lg:overflow-y-auto lg:pb-0"
        >
          {results.length > 0 ? (
            <>
              <ul className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-1 xl:grid-cols-2">
                {results.map((listing, index) => (
                  <li
                    key={listing.id}
                    data-listing-id={listing.id}
                    className="min-w-0"
                    onPointerEnter={
                      onListingHover
                        ? () => onListingHover(listing.id)
                        : undefined
                    }
                    onPointerLeave={
                      onListingHover ? () => onListingHover(null) : undefined
                    }
                    onFocus={
                      onListingHover
                        ? () => onListingHover(listing.id)
                        : undefined
                    }
                    onBlur={
                      onListingHover
                        ? (event) => {
                            const next = event.relatedTarget;

                            if (
                              !(next instanceof Node) ||
                              !event.currentTarget.contains(next)
                            ) {
                              onListingHover(null);
                            }
                          }
                        : undefined
                    }
                    onClick={
                      onListingSelect
                        ? () => onListingSelect(listing.id)
                        : undefined
                    }
                  >
                    <ListingCard
                      listing={listing}
                      locale={locale}
                      variant="list"
                      priority={index < 2}
                      headingLevel={2}
                      now={now}
                      highlighted={hoveredListingId === listing.id}
                      selected={selectedListingId === listing.id}
                    />
                  </li>
                ))}
              </ul>
              {pagination ? (
                <div className="px-3 pb-4 sm:px-4">{pagination}</div>
              ) : null}
            </>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 py-16 text-center">
              <span className="flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <SearchXIcon aria-hidden="true" className="size-6" />
              </span>
              <h2 className="font-display text-xl font-semibold text-ink">
                {t("emptyTitle")}
              </h2>
              <p className="max-w-sm text-sm text-muted-foreground">
                {t("emptyDescription")}
              </p>
              {emptyAction}
            </div>
          )}
        </div>
      </section>

      {mobileMap ? <div className="lg:hidden">{mobileMap}</div> : null}
    </div>
  );
}
