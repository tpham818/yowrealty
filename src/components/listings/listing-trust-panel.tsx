import Link from "next/link";
import { AlertTriangleIcon, FlagIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import type { Locale } from "@/i18n/routing";
import type { UnavailableReportLevel } from "@/lib/trust/fakeness";
import type { Listing } from "@/types/listing";
import { cn } from "@/lib/utils";

const LEVEL_CLASS: Record<UnavailableReportLevel, string> = {
  none: "",
  yellow: "text-amber-600",
  orange: "text-orange-600",
  red: "text-red-600",
};

const FAKENESS_CLASS = {
  green: "bg-emerald-500",
  orange: "bg-amber-500",
  dark_orange: "bg-orange-600",
  red: "bg-red-600",
} as const;

export function ListingTrustPanel({
  listing,
  locale,
}: {
  listing: Listing;
  locale: Locale;
}) {
  const t = useTranslations("listing.trust");
  const trust = listing.trust;

  if (!trust) return null;

  const showAvailability = trust.lastPostedAt !== null;
  const showWarning = trust.unavailableReports > 0;
  const scorePercent = Math.round(trust.availabilityScore * 100);

  return (
    <section
      aria-label={t("availability")}
      className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-4">
          {showAvailability ? (
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-sm font-semibold text-ink">
                  {t("availability")}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {trust.daysSincePosted === 0
                    ? t("repostedToday")
                    : t("reposted", { days: trust.daysSincePosted ?? 0 })}
                </p>
              </div>
              <div
                role="meter"
                aria-valuemin={5}
                aria-valuemax={100}
                aria-valuenow={scorePercent}
                aria-label={t("availability")}
                className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className={cn(
                    "h-full rounded-full transition-[width]",
                    trust.availabilityScore > 0.6
                      ? "bg-emerald-500"
                      : trust.availabilityScore > 0.3
                        ? "bg-amber-500"
                        : "bg-red-500",
                  )}
                  style={{ width: `${scorePercent}%` }}
                />
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="flex items-center gap-1.5 text-sm text-ink">
              <span
                aria-hidden="true"
                className={cn(
                  "size-2.5 shrink-0 rounded-full",
                  FAKENESS_CLASS[trust.fakeness],
                )}
              />
              <span className="font-medium">{t("fakeness")}:</span>
              <span className="text-muted-foreground">
                {t(`fakenessLevels.${trust.fakeness}`)}
              </span>
            </p>

            {showWarning ? (
              <p
                className={cn(
                  "flex items-center gap-1.5 text-sm",
                  LEVEL_CLASS[trust.unavailableWarning],
                )}
              >
                <AlertTriangleIcon
                  aria-hidden="true"
                  className="size-4 shrink-0"
                />
                {t("unavailableWarning", {
                  count: trust.unavailableReports,
                })}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1">
          <Link
            href={`/${locale}/report?listing=${encodeURIComponent(listing.slug)}`}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            {trust.unavailableWarning === "red" ? (
              <AlertTriangleIcon aria-hidden="true" className="size-4" />
            ) : (
              <FlagIcon aria-hidden="true" className="size-4" />
            )}
            {t("report")}
          </Link>
          <p className="max-w-40 text-right text-[11px] text-muted-foreground">
            {t("reportHint")}
          </p>
        </div>
      </div>
    </section>
  );
}
