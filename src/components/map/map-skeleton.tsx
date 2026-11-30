import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Fixed-size skeleton for the map slot. Keeping it inside the slot avoids
 * layout shift when the MapLibre chunk finishes loading.
 */
export function MapSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative h-full w-full overflow-hidden bg-muted",
        className,
      )}
    >
      <Skeleton className="absolute inset-0 rounded-none opacity-70" />
    </div>
  );
}
