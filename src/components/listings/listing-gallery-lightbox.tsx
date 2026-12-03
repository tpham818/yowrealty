"use client";

import { useState, type KeyboardEvent } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  PlayIcon,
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
import type { Locale } from "@/i18n/routing";
import { getDistrict } from "@/lib/data/districts";
import { PROPERTY_TYPE_LABELS } from "@/lib/data/taxonomy";
import { formatDate } from "@/lib/format/date";
import { getListingPriceLabel } from "@/lib/listings/price-label";
import { getListingSummary } from "@/lib/listings/summary";
import { formatDuration } from "@/lib/format/duration";
import { cn } from "@/lib/utils";
import type { Listing, ListingImage, ListingVideo } from "@/types/listing";

import { ListingContactDialog } from "./listing-contact-dialog";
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
  /** Videos appended after the photos in the viewer. */
  videos?: ListingVideo[];
  photosLabel?: string;
  extraPhotosLabel?: string;
}

type GalleryMedia =
  | { kind: "image"; image: ListingImage }
  | { kind: "video"; video: ListingVideo };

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
  videos = [],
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
  const media: GalleryMedia[] = [
    ...primaryPhotos.map((image) => ({ kind: "image" as const, image })),
    ...extras.map((image) => ({ kind: "image" as const, image })),
    ...videos.map((video) => ({ kind: "video" as const, video })),
  ];
  const groups: {
    label?: string;
    items: GalleryMedia[];
    start: number;
  }[] = [];
  let groupStart = 0;

  for (const group of [
    {
      label: photosLabel,
      items: primaryPhotos.map((image) => ({
        kind: "image" as const,
        image,
      })),
    },
    {
      label: extraPhotosLabel,
      items: extras.map((image) => ({ kind: "image" as const, image })),
    },
    {
      label: detailT("videos"),
      items: videos.map((video) => ({ kind: "video" as const, video })),
    },
  ]) {
    if (group.items.length === 0) {
      continue;
    }

    groups.push({ ...group, start: groupStart });
    groupStart += group.items.length;
  }

  const showGroupLabels = groups.length > 1 || Boolean(photosLabel);
  const safeIndex = Math.min(Math.max(activeIndex, 0), media.length - 1);
  const activeItem = media[safeIndex];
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
    if (media.length === 0) {
      return;
    }

    setActiveIndex(
      (current) => (current + offset + media.length) % media.length,
    );
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    // Let the native player handle keys while a video is focused/playing.
    const target = event.target;

    if (
      target instanceof HTMLElement &&
      (target.closest("video") || target.closest("[data-media-controls]"))
    ) {
      return;
    }

    if (media.length < 2) {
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
              {activeItem?.kind === "image" ? (
                <RemoteImage
                  src={activeItem.image.url}
                  alt={activeItem.image.alt[locale]}
                  fill
                  priority
                  sizes="(min-width: 1024px) calc(100vw - 360px), 100vw"
                  className="object-contain"
                />
              ) : activeItem?.kind === "video" ? (
                <video
                  key={activeItem.video.id}
                  controls
                  playsInline
                  preload="metadata"
                  poster={activeItem.video.posterUrl}
                  aria-label={t("showVideo", {
                    title:
                      activeItem.video.title?.[locale] ||
                      listing.title[locale],
                  })}
                  data-media-controls
                  className="size-full object-contain"
                >
                  <source src={activeItem.video.url} type="video/mp4" />
                </video>
              ) : null}

              {media.length > 1 ? (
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

              {activeItem ? (
                <p className="sr-only" aria-live="polite">
                  {activeItem.kind === "video"
                    ? t("videoCountLabel", {
                        current: safeIndex + 1,
                        total: media.length,
                      })
                    : t("imageCountLabel", {
                        current: safeIndex + 1,
                        total: media.length,
                      })}
                </p>
              ) : null}
            </div>

            {media.length > 1 ? (
              <div className="shrink-0 space-y-2 border-t border-border bg-card p-3">
                {groups.map((group) => (
                  <section
                    key={`${group.label ?? "photos"}-${group.start}`}
                    className="space-y-1"
                    aria-label={group.label}
                  >
                    {showGroupLabels && group.label ? (
                      <p className="px-0.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                        {group.label} ({group.items.length})
                      </p>
                    ) : null}

                    <ul className="flex gap-2 overflow-x-auto">
                      {group.items.map((item, index) => {
                        const mediaIndex = group.start + index;
                        const isVideo = item.kind === "video";
                        const url = isVideo
                          ? item.video.posterUrl
                          : item.image.url;

                        return (
                          <li key={`${url}-${mediaIndex}`} className="shrink-0">
                            <button
                              type="button"
                              aria-label={
                                isVideo
                                  ? t("showVideo", {
                                      title:
                                        item.video.title?.[locale] ||
                                        listing.title[locale],
                                    })
                                  : t("showPhoto", {
                                      number: mediaIndex + 1,
                                    })
                              }
                              aria-current={
                                mediaIndex === safeIndex ? "true" : undefined
                              }
                              onClick={() => setActiveIndex(mediaIndex)}
                              className={cn(
                                "relative block h-16 w-24 overflow-hidden rounded-md border-2 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none motion-reduce:transition-none",
                                mediaIndex === safeIndex
                                  ? "border-highlight"
                                  : "border-transparent hover:border-border",
                              )}
                            >
                              <RemoteImage
                                src={url}
                                alt=""
                                fill
                                sizes="96px"
                              />
                              {isVideo ? (
                                <>
                                  <span className="absolute inset-0 grid place-items-center bg-ink/20">
                                    <span className="grid size-6 place-items-center rounded-full bg-card/95 text-ink">
                                      <PlayIcon
                                        aria-hidden="true"
                                        className="size-3"
                                      />
                                    </span>
                                  </span>
                                  {item.video.durationSeconds ? (
                                    <span className="absolute right-1 bottom-1 rounded bg-ink/80 px-1 text-[10px] font-semibold text-brand-foreground tabular-nums">
                                      {formatDuration(
                                        item.video.durationSeconds,
                                      )}
                                    </span>
                                  ) : null}
                                </>
                              ) : null}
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
              <ListingContactDialog
                locale={locale}
                listing={{ slug: listing.slug, title: listing.title[locale] }}
                phone={footerT("phone")}
                triggerLabel={contactT("button")}
                triggerHref={contactHref(listing.slug)}
                triggerClassName="w-full"
                modal
              />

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
              </div>
            </div>
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  );
}
