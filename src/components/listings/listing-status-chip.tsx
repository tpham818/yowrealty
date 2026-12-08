import { AlertTriangleIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import type { TrustStatusItem, TrustStatusTone } from "@/lib/trust/status";
import { cn } from "@/lib/utils";

const STATUS_KEY = {
  likely_fake: "status.likelyFake",
  reported_fake: "status.reportedFake",
  may_be_gone: "status.mayBeGone",
} as const;

const TONE_CLASS: Record<TrustStatusTone, string> = {
  amber: "border-amber-500/30 bg-amber-500/10 text-amber-800",
  red: "border-red-500/30 bg-red-500/10 text-red-700",
};

/** Short, worded warning chip shared by cards and the detail panel. */
export function ListingStatusChip({
  status,
  className,
}: {
  status: TrustStatusItem;
  className?: string;
}) {
  const t = useTranslations("listing.trust");
  const label =
    status.kind === "unavailable"
      ? t("status.unavailableReports", { count: status.count ?? 0 })
      : t(STATUS_KEY[status.kind]);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
        TONE_CLASS[status.tone],
        className,
      )}
    >
      <AlertTriangleIcon aria-hidden="true" className="size-3 shrink-0" />
      {label}
    </span>
  );
}
