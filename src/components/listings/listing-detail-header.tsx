import { ExternalLinkIcon, MapPinIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import type { Locale } from "@/i18n/routing";
import { getDistrict } from "@/lib/data/districts";
import { PROPERTY_TYPE_LABELS } from "@/lib/data/taxonomy";
import { formatDate } from "@/lib/format/date";
import { isNewListing } from "@/lib/listings/new";
import { getListingPriceLabel } from "@/lib/listings/price-label";
import { getListingSummary } from "@/lib/listings/summary";
import type { Listing } from "@/types/listing";

import { SpecRow } from "./spec-row";

export interface ListingDetailHeaderProps {
  listing: Listing;
  locale: Locale;
  /** Current date from `getListingsNow()`, threaded through from the page. */
  now: Date;
}

/**
 * Title and price, then address, specs (or the project website for buildings),
 * listing date and the newness badge.
 */
export function ListingDetailHeader({
  listing,
  locale,
  now,
}: ListingDetailHeaderProps) {
  const t = useTranslations("listing");
  const detailT = useTranslations("listing.detail");

  const summary = getListingSummary(listing);
  const isBuilding = listing.listingType === "building";
  const websiteUrl =
    listing.listingType === "building" ? listing.websiteUrl : undefined;
  const isLand = listing.propertyType === "land";
  const isNew = isNewListing(listing.listedAt, now);
  const district = getDistrict(listing.address.district);
  const address = [
    listing.address.street,
    listing.address.ward,
    district?.name,
    t("city"),
  ]
    .filter(Boolean)
    .join(", ");
  const price = getListingPriceLabel(listing, locale, t("priceFrom"));

  return (
    <header className="space-y-4">
      {isNew ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-brand px-2.5 py-0.5 text-xs font-semibold text-brand-foreground">
            {t("newBadge")}
          </span>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <h1 className="min-w-0 font-display text-title leading-tight font-semibold text-ink sm:text-4xl">
          {listing.title[locale]}
        </h1>

        <p className="self-end font-display text-2xl font-semibold whitespace-nowrap text-ink tabular-nums sm:shrink-0 sm:self-auto sm:text-right sm:text-3xl">
          {price}
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-2">
        <p className="flex items-start gap-1.5 text-muted-foreground">
          <MapPinIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{address}</span>
        </p>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {isBuilding ? (
            websiteUrl ? (
              <a
                href={websiteUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-ink underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                {detailT("website")}
                <ExternalLinkIcon
                  aria-hidden="true"
                  className="size-3.5 shrink-0"
                />
              </a>
            ) : null
          ) : (
            <SpecRow
              summary={summary}
              locale={locale}
              showBeds={!isLand}
              showBaths={!isLand}
            />
          )}

          {!isBuilding || websiteUrl ? (
            <span
              aria-hidden="true"
              className="hidden h-4 w-px bg-border sm:block"
            />
          ) : null}

          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <span>{PROPERTY_TYPE_LABELS[listing.propertyType][locale]}</span>
            <span aria-hidden="true" className="text-border">
              ·
            </span>
            <span className="tabular-nums">
              {detailT("listedOn", {
                date: formatDate(listing.listedAt, locale),
              })}
            </span>
          </p>
        </div>
      </div>
    </header>
  );
}
