import type { ReactNode, Ref, UIEventHandler } from "react";
import { SearchXIcon } from "lucide-react";
import { useTranslations } from "next-intl";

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
  /** Sort control supplied by the client explorer; omitted in the fallback. */
  sort?: ReactNode;
  /** Clear-filters action supplied by the client explorer. */
  emptyAction?: ReactNode;
  /** Map trigger/sheet; omitted in the fallback. */
  mapSheet?: ReactNode;
  selectedListingId?: string | null;
  hoveredListingId?: string | null;
  onListingHover?: (id: string | null) => void;
  onListingSelect?: (id: string) => void;
  /** Results list scroll container, used to restore browsing position. */
  listRef?: Ref<HTMLDivElement>;
  onListScroll?: UIEventHandler<HTMLDivElement>;
}

/**
 * Presentational results layout. The map is hidden by default and only shown
 * on demand through the map sheet, so the list gets the full width. The server
 * fallback and the hydrated client explorer share it so the prerendered HTML
 * and the filtered view keep the same structure.
 */
export function ResultsView({
  locale,
  kind,
  results,
  now,
  total = results.length,
  pagination,
  sort,
  emptyAction,
  mapSheet,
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
    <div className="flex flex-col lg:h-[calc(100dvh-var(--header-h)-var(--filterbar-h))] lg:overflow-hidden">
      <section
        aria-labelledby="results-heading"
        className="flex min-w-0 flex-col bg-background lg:h-full lg:overflow-hidden"
      >
        <header className="border-b border-border bg-card px-4 py-2 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h1
                id="results-heading"
                className="font-display text-lg leading-tight font-semibold text-ink sm:text-xl"
              >
                {title}
              </h1>
              <p
                aria-live="polite"
                className="mt-0.5 text-xs text-muted-foreground tabular-nums"
              >
                {count}
              </p>
            </div>
            {sort}
          </div>
        </header>

        <div
          ref={listRef}
          onScroll={onListScroll}
          className="flex-1 pb-24 lg:overflow-y-auto"
        >
          {results.length > 0 ? (
            <>
              <ul className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-3 2xl:grid-cols-4">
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

      {mapSheet}
    </div>
  );
}
