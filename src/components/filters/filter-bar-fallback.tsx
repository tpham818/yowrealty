import { Skeleton } from "@/components/ui/skeleton";

/**
 * Static shell for the quick-filter bar. It reserves the exact height while
 * the URL-reading client controls hydrate.
 */
export function FilterBarFallback() {
  return (
    <div
      aria-hidden="true"
      className="sticky top-(--header-h) z-30 border-b border-border bg-card lg:h-(--filterbar-h)"
    >
      <div className="mx-auto flex w-full max-w-page flex-col gap-2 px-4 py-3 sm:px-6 lg:h-full lg:flex-row lg:items-center lg:gap-2 lg:px-8 lg:py-0">
        <Skeleton className="h-10 w-full shrink-0 rounded-full sm:w-full lg:w-[340px]" />
        <div className="flex min-w-0 flex-wrap items-center gap-2 lg:flex-1 lg:flex-nowrap lg:overflow-hidden">
          <Skeleton className="h-10 w-24 shrink-0 rounded-full" />
          <Skeleton className="h-10 w-24 shrink-0 rounded-full" />
          <Skeleton className="h-10 w-28 shrink-0 rounded-full" />
          <Skeleton className="h-10 w-28 shrink-0 rounded-full" />
          <Skeleton className="h-10 w-32 shrink-0 rounded-full" />
        </div>
      </div>
    </div>
  );
}
