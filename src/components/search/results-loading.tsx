import { FilterBarFallback } from "@/components/filters/filter-bar-fallback";
import { ListingCardSkeleton } from "@/components/listings/listing-card-skeleton";
import { MapSkeleton } from "@/components/map/map-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Server-rendered placeholder while a filter, sort or page change queries
 * Postgres. It mirrors the results layout so the map and cards do not jump when
 * the real page streams in.
 */
export function ResultsLoading() {
  return (
    <>
      <FilterBarFallback />
      <div
        aria-busy="true"
        className="flex flex-col lg:h-[calc(100dvh-var(--header-h)-var(--filterbar-h))] lg:flex-row lg:overflow-hidden"
      >
        <div className="hidden lg:block lg:h-full lg:w-1/2 lg:border-r lg:border-border">
          <MapSkeleton />
        </div>

        <section className="flex min-w-0 flex-col bg-background lg:h-full lg:w-1/2 lg:overflow-hidden">
          <header className="border-b border-border bg-card px-4 py-3 sm:px-6">
            <Skeleton className="h-8 w-64 motion-reduce:animate-none" />
            <div className="mt-2 flex items-center justify-between gap-3">
              <Skeleton className="h-5 w-48 motion-reduce:animate-none" />
              <Skeleton className="h-8 w-28 motion-reduce:animate-none" />
            </div>
          </header>

          <div className="flex-1 pb-24 lg:overflow-hidden lg:pb-0">
            <ul className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-1 xl:grid-cols-2">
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
