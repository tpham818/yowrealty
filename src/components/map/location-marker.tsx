import { cn } from "@/lib/utils";

export interface LocationMarkerProps {
  /** Accessible name for the static marker. */
  label: string;
  className?: string;
}

/**
 * Simple dot marker for the detail-page map preview. Unlike the price pills on
 * the results map it carries no price and is not interactive.
 */
export function LocationMarker({ label, className }: LocationMarkerProps) {
  return (
    <span
      role="img"
      aria-label={label}
      className={cn(
        "block size-5 rounded-full border-[3px] border-brand-foreground bg-ink shadow-card",
        className,
      )}
    />
  );
}
