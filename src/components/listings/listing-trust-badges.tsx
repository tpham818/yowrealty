import { useTranslations } from "next-intl";

import { postedAge, trustStatusItems } from "@/lib/trust/status";
import { cn } from "@/lib/utils";
import type { Listing } from "@/types/listing";

import { ListingStatusChip } from "./listing-status-chip";

/**
 * Compact status row for listing cards (YOW-0025).
 *
 * The posted age is always shown when the listing has a source post; warning
 * chips appear only when something is actually wrong. That keeps healthy cards
 * calm and makes the rare warnings stand out.
 */
export function ListingTrustBadges({
  listing,
  className,
}: {
  listing: Listing;
  className?: string;
}) {
  const t = useTranslations("listing.trust");
  const trust = listing.trust;

  if (!trust) return null;

  const age =
    trust.daysSincePosted === null ? null : postedAge(trust.daysSincePosted);
  const statuses = trustStatusItems(trust);

  if (!age && statuses.length === 0) return null;

  return (
    <div
      className={cn(
        "pointer-events-none relative z-10 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs",
        className,
      )}
    >
      {age ? (
        <span className="text-muted-foreground">
          {age.unit === "today" || age.unit === "yesterday"
            ? t(`posted.${age.unit}`)
            : t(`posted.${age.unit}`, { count: age.count })}
        </span>
      ) : null}

      {statuses.map((status) => (
        <ListingStatusChip key={status.kind} status={status} />
      ))}
    </div>
  );
}
