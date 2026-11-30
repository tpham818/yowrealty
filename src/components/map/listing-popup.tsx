"use client";

import { useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon, MapPinIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { RangeSpecRow, SpecRow } from "@/components/listings/spec-row";
import { RemoteImage } from "@/components/media/remote-image";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getDistrict } from "@/lib/data/districts";
import { formatPriceShort, formatRentShort } from "@/lib/format/money";
import { isNewListing } from "@/lib/listings/new";
import { getListingSummary } from "@/lib/listings/summary";
import { cn } from "@/lib/utils";
import type { Listing } from "@/types/listing";

export interface ListingPopupProps {
  listing: Listing;
  locale: Locale;
}

/**
 * Zillow-style map popup: a photo carousel above the price, specs and address.
 * The details block links to the full listing; the carousel controls stay
 * outside the link so they can navigate photos independently.
 */
export function ListingPopup({ listing, locale }: ListingPopupProps) {
  const t = useTranslations("listing");
  const [photoIndex, setPhotoIndex] = useState(0);

  const summary = getListingSummary(listing);
  const imageCount = listing.images.length;
  const currentImage = listing.images[photoIndex] ?? listing.images[0];
  const isBuilding = listing.listingType === "building";
  const isLand = listing.propertyType === "land";
  const isRent = listing.kind === "rent";
  const isNew = isNewListing(listing.listedAt);

  const price = isRent
    ? formatRentShort(summary.minPriceVnd, locale)
    : formatPriceShort(summary.minPriceVnd, locale);
  const pricePrefix = isBuilding ? `${t("priceFrom")} ` : "";

  const districtName = getDistrict(listing.address.district)?.name[locale];
  const address = [
    listing.address.street[locale],
    listing.address.ward[locale],
    districtName,
    t("city"),
  ]
    .filter(Boolean)
    .join(", ");

  function showPreviousPhoto() {
    setPhotoIndex((index) => (index - 1 + imageCount) % imageCount);
  }

  function showNextPhoto() {
    setPhotoIndex((index) => (index + 1) % imageCount);
  }

  return (
    <div className="flex min-h-0 w-full flex-col overflow-hidden bg-card">
      <div className="relative h-[180px] min-h-0 w-full shrink overflow-hidden bg-muted">
        {currentImage ? (
          <RemoteImage
            src={currentImage.url}
            alt={currentImage.alt[locale]}
            fill
            sizes="(min-width: 64rem) 360px, calc(100vw - 2rem)"
            className="object-cover"
          />
        ) : null}

        {isNew ? (
          <span className="absolute top-2 left-2 rounded-full bg-highlight px-2 py-0.5 text-[11px] font-semibold text-highlight-foreground shadow-sm">
            {t("newBadge")}
          </span>
        ) : null}

        {imageCount > 1 ? (
          <>
            <button
              type="button"
              aria-label={t("previousPhoto")}
              onClick={showPreviousPhoto}
              className="absolute top-1/2 left-2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-ink/55 text-brand-foreground shadow-sm backdrop-blur-sm transition-colors hover:bg-ink/75 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              <ChevronLeftIcon className="size-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-label={t("nextPhoto")}
              onClick={showNextPhoto}
              className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-ink/55 text-brand-foreground shadow-sm backdrop-blur-sm transition-colors hover:bg-ink/75 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              <ChevronRightIcon className="size-5" aria-hidden="true" />
            </button>

            <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-full bg-ink/45 px-1 backdrop-blur-sm">
              {listing.images.map((image, index) => (
                <button
                  key={image.url}
                  type="button"
                  aria-label={t("showPhoto", { number: index + 1 })}
                  aria-current={index === photoIndex ? "true" : undefined}
                  onClick={() => setPhotoIndex(index)}
                  className="grid size-5 place-items-center rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-1.5 rounded-full transition-colors motion-reduce:transition-none",
                      index === photoIndex
                        ? "bg-brand-foreground"
                        : "bg-brand-foreground/50",
                    )}
                  />
                </button>
              ))}
            </div>
          </>
        ) : null}
      </div>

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
