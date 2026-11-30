import { useTranslations } from "next-intl";

import type { Locale } from "@/i18n/routing";
import { formatArea } from "@/lib/format/area";
import { formatPriceShort, formatRentShort } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import type { BuildingListing } from "@/types/listing";

export interface ListingFloorPlansProps {
  listing: BuildingListing;
  locale: Locale;
}

/**
 * Display-only pricing and availability table for a building's floor plans.
 * Rows are not links because units are not separate listings in this release.
 */
export function ListingFloorPlans({ listing, locale }: ListingFloorPlansProps) {
  const t = useTranslations("listing.detail");
  const isRent = listing.kind === "rent";

  const columns = [
    "unit",
    "beds",
    "baths",
    "area",
    "priceFrom",
    "available",
  ] as const;

  return (
    <section
      aria-labelledby="listing-pricing-availability-heading"
      className="space-y-3"
    >
      <h2
        id="listing-pricing-availability-heading"
        className="font-display text-xl font-semibold text-ink"
      >
        {t("pricingAndAvailability")}
      </h2>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <thead className="bg-muted text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            <tr>
              {columns.map((column) => (
                <th
                  key={column}
                  scope="col"
                  className="px-4 py-3 font-semibold whitespace-nowrap"
                >
                  {t(`floorPlanColumns.${column}`)}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-border">
            {listing.floorPlans.map((plan) => (
              <tr key={plan.id}>
                <th
                  scope="row"
                  className="px-4 py-3 font-medium whitespace-nowrap text-ink"
                >
                  {plan.name[locale]}
                </th>
                <td className="px-4 py-3 text-muted-foreground tabular-nums">
                  {formatNumber(plan.beds, locale)}
                </td>
                <td className="px-4 py-3 text-muted-foreground tabular-nums">
                  {formatNumber(plan.baths, locale)}
                </td>
                <td className="px-4 py-3 text-muted-foreground tabular-nums">
                  {formatArea(plan.areaM2, locale)}
                </td>
                <td className="px-4 py-3 font-medium text-ink tabular-nums">
                  {isRent
                    ? formatRentShort(plan.priceVnd, locale)
                    : formatPriceShort(plan.priceVnd, locale)}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {plan.available > 0 ? (
                    <span className="inline-flex items-center gap-1.5 text-ink">
                      <span
                        aria-hidden="true"
                        className="size-2 rounded-full bg-success"
                      />
                      <span>{formatNumber(plan.available, locale)}</span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">
                      {t("soldOut")}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-muted-foreground">{t("floorPlanNote")}</p>
    </section>
  );
}
