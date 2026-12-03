import { ListingCardSkeleton } from "@/components/listings/listing-card-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Home featured row placeholder. It mirrors the section layout so streaming the
 * featured listings does not shift the hero/stats content.
 */
export function HomeFeaturedListingsSkeleton() {
  return (
    <section aria-hidden="true" className="bg-background">
      <div className="mx-auto w-full max-w-page px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Skeleton className="h-8 w-40 motion-reduce:animate-none sm:h-10 sm:w-56" />
          <Skeleton className="h-5 w-24 motion-reduce:animate-none" />
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <ListingCardSkeleton key={index} variant="grid" />
          ))}
        </div>
      </div>
    </section>
  );
}
