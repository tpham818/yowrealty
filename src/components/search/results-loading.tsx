import { FilterBarFallback } from "@/components/filters/filter-bar-fallback";
import { ListingCardSkeleton } from "@/components/listings/listing-card-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Server-rendered placeholder while a filter, sort or page change queries
 * Postgres. It mirrors the results layout so the cards do not jump when the
 * real page streams in.
 */
export function ResultsLoading() {
  return (
    <>
      <FilterBarFallback />
      <div
        aria-busy="true"
        className="flex flex-col lg:h-[calc(100dvh-var(--header-h)-var(--filterbar-h))] lg:overflow-hidden"
      >
        <section className="flex min-w-0 flex-col bg-background lg:h-full lg:overflow-hidden">
          <header className="border-b border-border bg-card px-4 py-2 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <Skeleton className="h-6 w-56 motion-reduce:animate-none sm:h-7" />
                <Skeleton className="mt-1.5 h-3 w-40 motion-reduce:animate-none" />
              </div>
              <Skeleton className="h-8 w-28 motion-reduce:animate-none" />
            </div>
          </header>

          <div className="flex-1 pb-24 lg:overflow-y-auto">
            <ul className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-3 2xl:grid-cols-4">
              {Array.from({ length: 6 }, (_, index) => (
                <li key={index} className="min-w-0">
                  <ListingCardSkeleton variant="list" />
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </>
  );
}
