import { cn } from "@/lib/utils";

/** Shared pill styling for the quick-filter bar controls. */
export const filterPillClass =
  "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-input bg-card px-4 text-sm font-medium whitespace-nowrap text-ink transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50";

export function filterPillClassName(
  active: boolean,
  className?: string,
): string {
  return cn(
    filterPillClass,
    active &&
      "border-brand bg-brand text-brand-foreground hover:bg-brand/90 hover:text-brand-foreground",
    className,
  );
}
