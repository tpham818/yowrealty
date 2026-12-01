"use client";

import { useState, type KeyboardEvent } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { RemoteImage } from "@/components/media/remote-image";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getDistrict } from "@/lib/data/districts";
import { PROPERTY_TYPE_LABELS } from "@/lib/data/taxonomy";
import { formatDate } from "@/lib/format/date";
import { getListingPriceLabel } from "@/lib/listings/price-label";
import { getListingSummary } from "@/lib/listings/summary";
import { cn } from "@/lib/utils";
import type { Listing, ListingImage } from "@/types/listing";

import { RangeSpecRow, SpecRow } from "./spec-row";

export interface ListingGalleryLightboxProps {
  listing: Listing;
  locale: Locale;
  initialIndex: number;
  onClose: () => void;
  /** Main photo set; defaults to `listing.images`. */
  photos?: ListingImage[];
  /** Additional photo set rendered as its own section in the thumbnail strip. */
  extraPhotos?: ListingImage[];
  photosLabel?: string;
  extraPhotosLabel?: string;
}

function contactHref(slug: string): string {
  return `/contact?listing=${encodeURIComponent(slug)}`;
}

/**
 * Full-screen Zillow-style photo viewer. The listing summary and contact
 * actions stay visible beside the photo on desktop and below it on mobile.
 */
export function ListingGalleryLightbox({
  listing,
  locale,
  initialIndex,
  onClose,
  photos,
  extraPhotos,
  photosLabel,
  extraPhotosLabel,
}: ListingGalleryLightboxProps) {
  const t = useTranslations("listing");
  const detailT = useTranslations("listing.detail");
  const contactT = useTranslations("listing.detail.contact");
  const footerT = useTranslations("footer");
  const [activeIndex, setActiveIndex] = useState(initialIndex);

  const primaryPhotos = photos ?? listing.images;
  const extras = extraPhotos ?? [];
  const images = [...primaryPhotos, ...extras];
  const groups: { label?: string; photos: ListingImage[]; start: number }[] =
    [];
  let groupStart = 0;

  for (const group of [
    { label: photosLabel, photos: primaryPhotos },
    { label: extraPhotosLabel, photos: extras },
  ]) {
    if (group.photos.length === 0) {
      continue;
    }

    groups.push({ ...group, start: groupStart });
    groupStart += group.photos.length;
  }

  const showGroupLabels = groups.length > 1 || Boolean(photosLabel);
  const safeIndex = Math.min(Math.max(activeIndex, 0), images.length - 1);
  const activeImage = images[safeIndex];
  const summary = getListingSummary(listing);
  const isBuilding = listing.listingType === "building";
  const isLand = listing.propertyType === "land";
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

  function movePhoto(offset: number) {
    if (images.length === 0) {
      return;
    }

    setActiveIndex(
      (current) => (current + offset + images.length) % images.length,
    );
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (images.length < 2) {
      return;
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      movePhoto(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      movePhoto(1);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose();
        }
      }}
    >
      <DialogContent
        showCloseButton={false}
        onKeyDown={handleKeyDown}
        className="fixed inset-0 top-0 left-0 z-50 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 bg-background p-0 sm:max-w-none"
      >
        <DialogTitle className="sr-only">{listing.title[locale]}</DialogTitle>
        <DialogDescription className="sr-only">
          {detailT("galleryLabel")}
        </DialogDescription>

        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-3 py-2 sm:px-4">
          <DialogClose asChild>
            <Button type="button" variant="ghost" size="sm">
              <ChevronLeftIcon aria-hidden="true" />
              {detailT("backToListing")}
            </Button>
          </DialogClose>

          <DialogClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={detailT("closeGallery")}
            >
              <XIcon aria-hidden="true" />
            </Button>
          </DialogClose>
        </header>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1fr)_22.5rem] lg:overflow-hidden">
          <div className="flex shrink-0 flex-col lg:h-full lg:min-h-0 lg:shrink">
            <div className="relative h-[52dvh] shrink-0 bg-muted lg:h-auto lg:min-h-0 lg:flex-1">
              {activeImage ? (
                <RemoteImage
                  src={activeImage.url}
                  alt={activeImage.alt[locale]}
                  fill
                  priority
                  sizes="(min-width: 1024px) calc(100vw - 360px), 100vw"
                  className="object-contain"
                />
              ) : null}

              {images.length > 1 ? (
                <>
                  <button
                    type="button"
                    aria-label={t("previousPhoto")}
                    onClick={() => movePhoto(-1)}
                    className="absolute top-1/2 left-3 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-ink/55 text-brand-foreground shadow-sm backdrop-blur-sm transition-colors hover:bg-ink/75 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                  >
                    <ChevronLeftIcon aria-hidden="true" className="size-5" />
                  </button>

                  <button
                    type="button"
                    aria-label={t("nextPhoto")}
                    onClick={() => movePhoto(1)}
                    className="absolute top-1/2 right-3 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-ink/55 text-brand-foreground shadow-sm backdrop-blur-sm transition-colors hover:bg-ink/75 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                  >
                    <ChevronRightIcon aria-hidden="true" className="size-5" />
                  </button>
                </>
              ) : null}

              {activeImage ? (
                <p className="sr-only" aria-live="polite">
                  {t("imageCountLabel", {
                    current: safeIndex + 1,
                    total: images.length,
                  })}
                </p>
              ) : null}
            </div>

            {images.length > 1 ? (
              <div className="shrink-0 space-y-2 border-t border-border bg-card p-3">
                {groups.map((group) => (
                  <section
                    key={`${group.label ?? "photos"}-${group.start}`}
                    className="space-y-1"
                    aria-label={group.label}
                  >
                    {showGroupLabels && group.label ? (
                      <p className="px-0.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                        {group.label} ({group.photos.length})
                      </p>
                    ) : null}

                    <ul className="flex gap-2 overflow-x-auto">
                      {group.photos.map((image, index) => {
                        const photoIndex = group.start + index;

                        return (
                          <li
                            key={`${image.url}-${photoIndex}`}
                            className="shrink-0"
                          >
                            <button
                              type="button"
                              aria-label={t("showPhoto", {
                                number: photoIndex + 1,
                              })}
                              aria-current={
                                photoIndex === safeIndex ? "true" : undefined
                              }
                              onClick={() => setActiveIndex(photoIndex)}
                              className={cn(
                                "relative block h-16 w-24 overflow-hidden rounded-md border-2 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none motion-reduce:transition-none",
                                photoIndex === safeIndex
                                  ? "border-highlight"
                                  : "border-transparent hover:border-border",
                              )}
                            >
                              <RemoteImage
                                src={image.url}
                                alt=""
                                fill
                                sizes="96px"
                              />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            ) : null}
          </div>

          <aside className="shrink-0 border-t border-border bg-card p-5 lg:overflow-y-auto lg:border-t-0 lg:border-l lg:p-6">
            <p className="font-display text-2xl font-semibold text-ink tabular-nums">
              {price}
            </p>

            <div className="mt-3">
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

            <p className="mt-3 flex items-start gap-1.5 text-sm text-muted-foreground">
              <MapPinIcon
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              <span>{address}</span>
            </p>

            <h2 className="mt-4 font-display text-xl leading-snug font-semibold text-ink">
              {listing.title[locale]}
            </h2>

            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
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

            <div className="mt-6 space-y-3">
              <Button asChild size="lg" className="w-full">
                <Link href={contactHref(listing.slug)}>
                  {contactT("button")}
                </Link>
              </Button>

              <div className="space-y-2 text-sm">
                <a
                  href={`tel:${footerT("phone").replace(/\s/g, "")}`}
                  className="flex items-center gap-2 rounded-sm underline-offset-4 hover:text-ink hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                  <PhoneIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                  {footerT("phone")}
                </a>

                <a
                  href={`mailto:${footerT("email")}`}
                  className="flex items-center gap-2 rounded-sm underline-offset-4 hover:text-ink hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                  <MailIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                  {footerT("email")}
                </a>

                <p className="flex items-center gap-2 text-muted-foreground">
                  <ClockIcon aria-hidden="true" className="size-4 shrink-0" />
                  {footerT("hours")}
                </p>
              </div>
            </div>
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  );
}
