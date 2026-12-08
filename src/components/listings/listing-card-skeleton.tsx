import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import type { ListingCardVariant } from "./listing-card";

export interface ListingCardSkeletonProps {
  variant?: ListingCardVariant;
  className?: string;
}

const SHELL_CLASSES: Record<ListingCardVariant, string> = {
  grid: "flex flex-col",
  list: "flex flex-col lg:grid lg:grid-cols-[40%_1fr] xl:flex xl:flex-col",
  compact: "flex items-center gap-3 p-2",
};

const IMAGE_CLASSES: Record<ListingCardVariant, string> = {
  grid: "aspect-[4/3] w-full rounded-none",
  list: "aspect-[16/9] w-full rounded-none lg:aspect-auto lg:h-full lg:min-h-[180px] xl:aspect-[16/9] xl:h-auto xl:min-h-0",
  compact: "size-22 shrink-0 rounded-md",
};

const CONTENT_CLASSES: Record<ListingCardVariant, string> = {
  grid: "gap-2 p-4 md:p-5",
  list: "gap-1.5 p-3",
  compact: "gap-1",
};

/**
 * Placeholder that mirrors `ListingCard` dimensions, including the list and
 * grid image aspect ratios. Hidden from assistive technology.
 */
export function ListingCardSkeleton({
  variant = "grid",
  className,
}: ListingCardSkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "overflow-hidden rounded-xl border border-border bg-card",
        SHELL_CLASSES[variant],
        className,
      )}
    >
      <Skeleton
        className={cn("motion-reduce:animate-none", IMAGE_CLASSES[variant])}
      />

      <div
        className={cn("flex min-w-0 flex-1 flex-col", CONTENT_CLASSES[variant])}
      >
        <Skeleton
          className={cn(
            "motion-reduce:animate-none",
            variant === "compact" ? "h-5 w-24" : "h-7 w-24",
          )}
        />

        <div
          className={cn(
            "space-y-2",
            variant === "grid" ? "min-h-[2.75rem]" : "min-h-0",
          )}
        >
          <Skeleton className="h-4 w-full motion-reduce:animate-none" />
          {variant !== "list" ? (
            <Skeleton
              className={cn(
                "h-4 motion-reduce:animate-none",
                variant === "compact" ? "w-1/2" : "w-2/3",
              )}
            />
          ) : null}
        </div>

        {variant !== "compact" ? (
          <Skeleton className="h-5 w-1/3 motion-reduce:animate-none" />
        ) : null}

        <Skeleton className="h-5 w-2/3 motion-reduce:animate-none" />

        {variant !== "compact" ? (
          <Skeleton className="h-3 w-3/4 motion-reduce:animate-none" />
        ) : null}
      </div>
    </div>
  );
}
