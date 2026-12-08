import Link from "next/link";
import { FlagIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import type { Locale } from "@/i18n/routing";
import { formatDate } from "@/lib/format/date";
import { postedAge, trustStatusItems } from "@/lib/trust/status";
import type { Listing } from "@/types/listing";

import { ListingStatusChip } from "./listing-status-chip";

/**
 * Full listing status section for the detail page (YOW-0025).
 *
 * Words, not meters: the posted date, any warning chips and a short note on how
 * reports are verified. The availability score itself never leaves the admin.
 */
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

  const age =
    trust.daysSincePosted === null ? null : postedAge(trust.daysSincePosted);
  const statuses = trustStatusItems(trust);
  const postedOn = trust.lastPostedAt
    ? formatDate(trust.lastPostedAt.slice(0, 10), locale)
    : null;

  return (
    <section
      aria-label={t("statusHeading")}
      className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-ink">
            {t("statusHeading")}
          </h2>

          {age ? (
            <p className="mt-1 text-sm text-muted-foreground">
              <span>
                {age.unit === "today" || age.unit === "yesterday"
                  ? t(`posted.${age.unit}`)
                  : t(`posted.${age.unit}`, { count: age.count })}
              </span>
              {trust.lastPostedAt && postedOn ? (
                <>
                  {" · "}
                  <time dateTime={trust.lastPostedAt}>{postedOn}</time>
                </>
              ) : null}
            </p>
          ) : null}

          {statuses.length > 0 ? (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {statuses.map((status) => (
                <li key={status.kind}>
                  <ListingStatusChip
                    status={status}
                    className="px-2.5 py-1 text-xs"
                  />
                </li>
              ))}
            </ul>
          ) : null}

          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            {t("methodology")}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1">
          <Link
            href={`/${locale}/report?listing=${encodeURIComponent(listing.slug)}`}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            <FlagIcon aria-hidden="true" className="size-4" />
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
