"use client";

import { MapPinIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { ListingImageCarousel } from "@/components/listings/listing-image-carousel";
import { RangeSpecRow, SpecRow } from "@/components/listings/spec-row";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getDistrict } from "@/lib/data/districts";
import { formatPriceShort, formatRentShort } from "@/lib/format/money";
import { isNewListing } from "@/lib/listings/new";
import { getListingSummary } from "@/lib/listings/summary";
import type { Listing } from "@/types/listing";

export interface ListingPopupProps {
  listing: Listing;
  locale: Locale;
  /** Current date from `getListingsNow()`, passed down through the map. */
  now: Date;
}

/**
 * Zillow-style map popup: a photo carousel above the price, specs and address.
 * Both the photo and the details block link to the full listing; the carousel
 * controls stay above the photo link so they can navigate photos independently.
 */
export function ListingPopup({ listing, locale, now }: ListingPopupProps) {
  const t = useTranslations("listing");
  const summary = getListingSummary(listing);
  const isBuilding = listing.listingType === "building";
  const isLand = listing.propertyType === "land";
  const isRent = listing.kind === "rent";
  const isNew = isNewListing(listing.listedAt, now);

  const price = isRent
    ? formatRentShort(summary.minPriceVnd, locale)
    : formatPriceShort(summary.minPriceVnd, locale);
  const pricePrefix = isBuilding ? `${t("priceFrom")} ` : "";

  const districtName = getDistrict(listing.address.district)?.name;
  const address = [
    listing.address.street,
    listing.address.ward,
    districtName,
    t("city"),
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="flex min-h-0 w-full flex-col overflow-hidden bg-card">
      <ListingImageCarousel
        images={listing.images}
        locale={locale}
        sizes="(min-width: 64rem) 360px, calc(100vw - 2rem)"
        href={`/homes/${listing.slug}`}
        linkLabel={listing.title[locale]}
        className="h-[180px] min-h-0 w-full shrink"
      >
        {isNew ? (
          <span className="absolute top-2 left-2 rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-brand-foreground shadow-sm">
            {t("newBadge")}
          </span>
        ) : null}
      </ListingImageCarousel>

      <Link
        href={`/homes/${listing.slug}`}
        className="block shrink-0 p-3 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <p className="font-display text-xl leading-tight font-semibold text-ink tabular-nums">
          {pricePrefix}
          {price}
        </p>

        <div className="mt-2">
          {isBuilding ? (
            <RangeSpecRow summary={summary} locale={locale} />
          ) : (
            <SpecRow
              summary={summary}
              locale={locale}
              showBeds={!isLand}
              showBaths={!isLand}
            />
          )}
        </div>

        <p className="mt-1.5 flex items-start gap-1.5 text-sm text-muted-foreground">
          <MapPinIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0">{address}</span>
        </p>
      </Link>
    </div>
  );
}
