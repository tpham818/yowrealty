"use client";

import { useState } from "react";
import { LayoutGridIcon, PlayIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { RemoteImage } from "@/components/media/remote-image";
import type { Locale } from "@/i18n/routing";
import { formatDuration } from "@/lib/format/duration";
import { cn } from "@/lib/utils";
import type { Listing, ListingImage, ListingVideo } from "@/types/listing";

import { ListingGalleryLightbox } from "./listing-gallery-lightbox";

const MOSAIC_LIMIT = 5;

export interface ListingGalleryProps {
  listing: Listing;
  locale: Locale;
  /**
   * Photos shown as a separate section below the main mosaic and included in
   * the lightbox (e.g. the parent building's gallery on a unit page).
   */
  extraImages?: ListingImage[];
  extraImagesLabel?: string;
  /** Label for the main photo group inside the lightbox. */
  photosLabel?: string;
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

function videoTitle(video: ListingVideo, listing: Listing, locale: Locale) {
  return video.title?.[locale] || listing.title[locale];
}

/**
 * Zillow-style photo mosaic plus the listing's videos.
 *
 * Cards, map popups and home rows never query videos, so this is the only
 * place that renders them. Images lead the gallery; videos follow as poster
 * cards with a play button. A video-only listing renders the video grid and
 * no mosaic, while its search card still shows the no-image empty state.
 */
export function ListingGallery({
  listing,
  locale,
  extraImages,
  extraImagesLabel,
  photosLabel,
}: ListingGalleryProps) {
  const t = useTranslations("listing");
  const detailT = useTranslations("listing.detail");
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const videos = listing.videos ?? [];

  // When a unit has no photos of its own, the building photos become the main
  // gallery instead of appearing twice.
  const hasPrimary = listing.images.length > 0;
  const photos = hasPrimary ? listing.images : (extraImages ?? []);
  const extra = hasPrimary ? (extraImages ?? []) : [];
  const allPhotos = [...photos, ...extra];
  const mosaicPhotos = photos.slice(0, MOSAIC_LIMIT);
  const cover = mosaicPhotos[0];
  const secondaryPhotos = mosaicPhotos.slice(1);
  const hasMedia = allPhotos.length > 0 || videos.length > 0;

  function openGallery(index: number) {
    setGalleryIndex(index);
    setGalleryOpen(true);
  }

  if (!hasMedia) {
    return null;
  }

  return (
    <section aria-label={detailT("galleryLabel")} className="space-y-4">
      {cover ? (
        <div className="relative">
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

          {allPhotos.length > 1 ? (
            <button
              type="button"
              onClick={() => openGallery(0)}
              className="absolute right-3 bottom-3 inline-flex items-center gap-2 rounded-full bg-card px-3 py-2 text-sm font-semibold text-ink shadow-card transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              <LayoutGridIcon aria-hidden="true" className="size-4" />
              {detailT("seeAllPhotos", { count: allPhotos.length })}
            </button>
          ) : null}
        </div>
      ) : null}

      {videos.length > 0 ? (
        <div>
          <h2 className="font-display text-lg font-semibold text-ink">
            {detailT("videos")}
          </h2>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {videos.map((video, index) => (
              <li key={video.id}>
                <button
                  type="button"
                  onClick={() => openGallery(allPhotos.length + index)}
                  aria-label={t("playVideo", {
                    title: videoTitle(video, listing, locale),
                  })}
                  className="group relative block aspect-video w-full overflow-hidden rounded-xl bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                  <RemoteImage
                    src={video.posterUrl}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
                    className="transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none"
                  />
                  <span className="absolute inset-0 grid place-items-center bg-ink/10">
                    <span className="grid size-12 place-items-center rounded-full bg-card/95 text-ink shadow-card">
                      <PlayIcon aria-hidden="true" className="size-5" />
                    </span>
                  </span>
                  {video.durationSeconds ? (
                    <span className="absolute right-2 bottom-2 rounded bg-ink/80 px-1.5 py-0.5 text-[11px] font-semibold text-brand-foreground tabular-nums">
                      {formatDuration(video.durationSeconds)}
                    </span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {galleryOpen ? (
        <ListingGalleryLightbox
          listing={listing}
          locale={locale}
          initialIndex={galleryIndex}
          photos={photos}
          extraPhotos={extra}
          videos={videos}
          photosLabel={photosLabel}
          extraPhotosLabel={extraImagesLabel}
          onClose={() => setGalleryOpen(false)}
        />
      ) : null}
    </section>
  );
}
