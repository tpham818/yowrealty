import { Skeleton } from "@/components/ui/skeleton";

/**
 * Static shell for the quick-filter bar. It reserves the exact height while
 * the URL-reading client controls hydrate.
 */
export function FilterBarFallback() {
  return (
    <div
      aria-hidden="true"
      className="sticky top-(--header-h) z-30 h-(--filterbar-h) border-b border-border bg-card"
    >
      <div className="mx-auto flex h-full w-full max-w-page items-center gap-2 overflow-hidden px-4 sm:px-6 lg:px-8">
        <Skeleton className="h-10 w-[220px] shrink-0 rounded-full sm:w-[280px] lg:w-[340px]" />
        <Skeleton className="h-10 w-24 shrink-0 rounded-full" />
        <Skeleton className="h-10 w-24 shrink-0 rounded-full" />
        <Skeleton className="h-10 w-28 shrink-0 rounded-full" />
        <Skeleton className="h-10 w-28 shrink-0 rounded-full" />
        <Skeleton className="h-10 w-32 shrink-0 rounded-full" />
      </div>
    </div>
  );
}
