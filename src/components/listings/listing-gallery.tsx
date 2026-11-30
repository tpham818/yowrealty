"use client";

import { useState } from "react";
import { LayoutGridIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { RemoteImage } from "@/components/media/remote-image";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import type { Listing } from "@/types/listing";

import { ListingGalleryLightbox } from "./listing-gallery-lightbox";

const MOSAIC_LIMIT = 5;

export interface ListingGalleryProps {
  listing: Listing;
  locale: Locale;
}

function secondaryImageClassName(index: number, total: number): string {
  if (total === 1) {
    return "md:col-span-2 md:row-span-2";
  }

  if (total === 2) {
    return "md:row-span-2";
  }

  if (total === 3 && index === 2) {
    return "md:col-span-2";
  }

  return "";
}

/**
 * Zillow-style photo mosaic: one large cover photo and up to four supporting
 * photos. Clicking any photo, or "See all photos", opens the full-screen photo
 * viewer with listing details and contact actions.
 */
export function ListingGallery({ listing, locale }: ListingGalleryProps) {
  const t = useTranslations("listing");
  const detailT = useTranslations("listing.detail");
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);

  const photos = listing.images;
  const mosaicPhotos = photos.slice(0, MOSAIC_LIMIT);
  const cover = mosaicPhotos[0];
  const secondaryPhotos = mosaicPhotos.slice(1);

  function openGallery(index: number) {
    setGalleryIndex(index);
    setGalleryOpen(true);
  }

  return (
    <section aria-label={detailT("galleryLabel")} className="relative">
      {cover ? (
        <div className="grid gap-2 md:h-[400px] md:grid-cols-4 md:grid-rows-2 lg:h-[460px] xl:h-[520px]">
          <button
            type="button"
            aria-label={t("showPhoto", { number: 1 })}
            onClick={() => openGallery(0)}
            className="relative aspect-video overflow-hidden rounded-xl bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none md:col-span-2 md:row-span-2 md:aspect-auto"
          >
            <RemoteImage
              src={cover.url}
              alt={cover.alt[locale]}
              fill
              priority
              sizes="(min-width: 768px) 50vw, 100vw"
              className="transition-transform duration-300 motion-reduce:transition-none"
            />
          </button>

          {secondaryPhotos.map((image, index) => (
            <button
              key={`${image.url}-${index}`}
              type="button"
              aria-label={t("showPhoto", { number: index + 2 })}
              onClick={() => openGallery(index + 1)}
              className={cn(
                "relative hidden overflow-hidden rounded-xl bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none md:block",
                secondaryImageClassName(index, secondaryPhotos.length),
              )}
            >
              <RemoteImage
                src={image.url}
                alt={image.alt[locale]}
                fill
                sizes="(min-width: 768px) 25vw, 100vw"
                className="transition-transform duration-300 motion-reduce:transition-none"
              />
            </button>
          ))}
        </div>
      ) : (
        <div className="aspect-video w-full rounded-xl bg-muted" />
      )}

      {photos.length > 1 ? (
        <button
          type="button"
          onClick={() => openGallery(0)}
          className="absolute right-3 bottom-3 inline-flex items-center gap-2 rounded-full bg-card px-3 py-2 text-sm font-semibold text-ink shadow-card transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          <LayoutGridIcon aria-hidden="true" className="size-4" />
          {detailT("seeAllPhotos", { count: photos.length })}
        </button>
      ) : null}

      {galleryOpen ? (
        <ListingGalleryLightbox
          listing={listing}
          locale={locale}
          initialIndex={galleryIndex}
          onClose={() => setGalleryOpen(false)}
        />
      ) : null}
    </section>
  );
}
