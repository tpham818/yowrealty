"use client";

import { useState, type MouseEvent, type ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { RemoteImage } from "@/components/media/remote-image";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import type { ListingImage } from "@/types/listing";

/** Cards and map popups show a short teaser, not the full gallery. */
export const CARD_CAROUSEL_IMAGE_LIMIT = 5;

export interface ListingImageCarouselProps {
  images: readonly ListingImage[];
  locale: Locale;
  sizes: string;
  /** Cap the teaser carousel; the detail gallery lives in another component. */
  maxImages?: number;
  /** Preload the current photo; use it for the first few cards above the fold. */
  priority?: boolean;
  /** Sizing classes for the photo frame. */
  className?: string;
  /** Extra classes for the photo itself, such as a hover zoom. */
  imageClassName?: string;
  /**
   * When set, clicking the photo opens this listing. The controls stay above
   * the link so they keep working independently.
   */
  href?: string;
  /** Accessible name for the photo link; defaults to the current photo's alt. */
  linkLabel?: string;
  /** Badges and other overlays drawn over the photo, beneath the controls. */
  children?: ReactNode;
}

/**
 * Photo carousel shared by the map popup and the results list cards.
 *
 * The frame is pointer-transparent so an outer card link can receive clicks on
 * the photo; only the photo link and the carousel controls opt back in.
 */
export function ListingImageCarousel({
  images,
  locale,
  sizes,
  maxImages = CARD_CAROUSEL_IMAGE_LIMIT,
  priority = false,
  className,
  imageClassName,
  href,
  linkLabel,
  children,
}: ListingImageCarouselProps) {
  const t = useTranslations("listing");
  const [photoIndex, setPhotoIndex] = useState(0);

  const visibleImages = maxImages > 0 ? images.slice(0, maxImages) : images;
  const imageCount = visibleImages.length;
  const currentIndex =
    imageCount > 0 ? Math.min(photoIndex, imageCount - 1) : 0;
  const currentImage = visibleImages[currentIndex];

  function showPreviousPhoto(event: MouseEvent) {
    event.stopPropagation();
    setPhotoIndex((index) => (index - 1 + imageCount) % imageCount);
  }

  function showNextPhoto(event: MouseEvent) {
    event.stopPropagation();
    setPhotoIndex((index) => (index + 1) % imageCount);
  }

  function showPhoto(index: number, event: MouseEvent) {
    event.stopPropagation();
    setPhotoIndex(index);
  }

  return (
    <div
      className={cn(
        "pointer-events-none relative overflow-hidden bg-muted",
        className,
      )}
    >
      {currentImage ? (
        href ? (
          <Link
            href={href}
            aria-label={linkLabel ?? currentImage.alt[locale]}
            className="pointer-events-auto absolute inset-0 block focus-visible:outline-none"
          >
            <RemoteImage
              src={currentImage.url}
              alt={currentImage.alt[locale]}
              fill
              sizes={sizes}
              priority={priority}
              className={imageClassName}
            />
          </Link>
        ) : (
          <RemoteImage
            src={currentImage.url}
            alt={currentImage.alt[locale]}
            fill
            sizes={sizes}
            priority={priority}
            className={imageClassName}
          />
        )
      ) : null}

      {children}

      {imageCount > 1 ? (
        <>
          <button
            type="button"
            aria-label={t("previousPhoto")}
            onClick={showPreviousPhoto}
            className="pointer-events-auto absolute top-1/2 left-2 z-10 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-ink/55 text-brand-foreground shadow-sm backdrop-blur-sm transition-colors hover:bg-ink/75 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none motion-reduce:transition-none"
          >
            <ChevronLeftIcon className="size-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={t("nextPhoto")}
            onClick={showNextPhoto}
            className="pointer-events-auto absolute top-1/2 right-2 z-10 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-ink/55 text-brand-foreground shadow-sm backdrop-blur-sm transition-colors hover:bg-ink/75 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none motion-reduce:transition-none"
          >
            <ChevronRightIcon className="size-5" aria-hidden="true" />
          </button>

          <div className="pointer-events-auto absolute bottom-1 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-full bg-ink/45 px-1 backdrop-blur-sm">
            {visibleImages.map((image, index) => (
              <button
                key={`${image.url}-${index}`}
                type="button"
                aria-label={t("showPhoto", { number: index + 1 })}
                aria-current={index === currentIndex ? "true" : undefined}
                onClick={(event) => showPhoto(index, event)}
                className="grid size-6 place-items-center rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-1.5 rounded-full transition-colors motion-reduce:transition-none",
                    index === currentIndex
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
  );
}
