import { useTranslations } from "next-intl";

import { RemoteImage } from "@/components/media/remote-image";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getDistrict } from "@/lib/data/districts";
import { formatPriceShort, formatRentShort } from "@/lib/format/money";
import { isNewListing } from "@/lib/listings/new";
import { getListingSummary } from "@/lib/listings/summary";
import { cn } from "@/lib/utils";
import type { Listing } from "@/types/listing";

import { RangeSpecRow, SpecRow } from "./spec-row";

export type ListingCardVariant = "grid" | "list" | "compact";

export interface ListingCardProps {
  listing: Listing;
  locale: Locale;
  variant?: ListingCardVariant;
  /** Preload the image; use it for the first few cards above the fold. */
  priority?: boolean;
  /** Injectable clock for deterministic "Mới" badges in tests. */
  now?: Date;
  /** Hovered or selected from the map; darkens the border. */
  highlighted?: boolean;
  /** Selected marker; adds a persistent focus ring. */
  selected?: boolean;
  className?: string;
}

const VARIANT_CLASSES: Record<ListingCardVariant, string> = {
  grid: "flex flex-col",
  list: "flex flex-col lg:grid lg:grid-cols-[40%_1fr] xl:flex xl:flex-col",
  compact: "flex items-center gap-3 p-2",
};

const IMAGE_CLASSES: Record<ListingCardVariant, string> = {
  grid: "aspect-[4/3] w-full",
  list: "aspect-[16/9] w-full lg:aspect-auto lg:h-full lg:min-h-[180px] xl:aspect-[16/9] xl:h-auto xl:min-h-0",
  compact: "size-22 shrink-0 rounded-md",
};

const IMAGE_SIZES: Record<ListingCardVariant, string> = {
  grid: "(min-width: 1280px) 25vw, (min-width: 768px) 50vw, 100vw",
  list: "(min-width: 1280px) 25vw, (min-width: 1024px) 20vw, (min-width: 640px) 50vw, 100vw",
  compact: "88px",
};

const CONTENT_CLASSES: Record<ListingCardVariant, string> = {
  grid: "gap-2 p-4 md:p-5",
  list: "gap-1.5 p-3",
  compact: "gap-1",
};

/**
 * Shared listing card for the home page, results list and map popups.
 *
 * The whole card is one link; keep it free of nested interactive elements.
 */
export function ListingCard({
  listing,
  locale,
  variant = "grid",
  priority = false,
  now,
  highlighted = false,
  selected = false,
  className,
}: ListingCardProps) {
  const t = useTranslations("listing");
  const summary = getListingSummary(listing);
  const cover = listing.images[0];
  const imageCount = listing.images.length;
  const isBuilding = listing.listingType === "building";
  const isLand = listing.propertyType === "land";
  const isRent = listing.kind === "rent";
  const isNew = isNewListing(listing.listedAt, now);

  const districtName = getDistrict(listing.address.district)?.name[locale];
  const location = [districtName, t("city")].filter(Boolean).join(", ");

  const shortPrice = isRent
    ? formatRentShort(summary.minPriceVnd, locale)
    : formatPriceShort(summary.minPriceVnd, locale);
  const pricePrefix = isBuilding ? `${t("priceFrom")} ` : "";

  return (
    <Link
      href={`/homes/${listing.slug}`}
      aria-current={selected ? "true" : undefined}
      data-active={selected ? "selected" : highlighted ? "hovered" : undefined}
      className={cn(
        "group relative block overflow-hidden rounded-xl border border-border bg-card text-left transition-shadow hover:shadow-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none motion-reduce:transition-none",
        highlighted && "border-ink shadow-card",
        selected &&
          "border-ink shadow-card ring-2 ring-ink ring-offset-2 ring-offset-background",
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      <div
        className={cn(
          "relative overflow-hidden bg-muted",
          IMAGE_CLASSES[variant],
        )}
      >
        {cover ? (
          <RemoteImage
            src={cover.url}
            alt={cover.alt[locale]}
            fill
            sizes={IMAGE_SIZES[variant]}
            priority={priority}
            className="transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        ) : null}

        <div className="absolute top-2 left-2 flex flex-wrap items-start gap-1">
          {isNew ? (
            <span className="rounded-full bg-highlight px-2 py-0.5 text-[11px] font-semibold text-highlight-foreground shadow-sm">
              {t("newBadge")}
            </span>
          ) : null}

          {summary.unitsAvailable !== undefined ? (
            <span className="rounded-full bg-card/95 px-2 py-0.5 text-[11px] font-semibold text-ink shadow-sm backdrop-blur-sm">
              {t("unitsAvailable", { count: summary.unitsAvailable })}
            </span>
          ) : null}
        </div>

        {imageCount > 1 ? (
          <span
            aria-label={t("imageCountLabel", {
              current: 1,
              total: imageCount,
            })}
            className="absolute right-2 bottom-2 rounded-full bg-brand/85 px-2 py-0.5 text-[11px] font-medium text-brand-foreground backdrop-blur-sm"
          >
            {t("imageCount", { current: 1, total: imageCount })}
          </span>
        ) : null}
      </div>

      <div
        className={cn("flex min-w-0 flex-1 flex-col", CONTENT_CLASSES[variant])}
      >
        <p
          className={cn(
            "font-semibold tracking-tight text-ink tabular-nums",
            variant === "compact" ? "text-sm" : "text-lg",
          )}
        >
          {pricePrefix}
          {shortPrice}
        </p>

        <h3
          className={cn(
            "font-medium text-ink",
            variant === "compact"
              ? "line-clamp-2 text-sm leading-snug"
              : variant === "list"
                ? "line-clamp-1 text-base leading-snug"
                : "line-clamp-2 min-h-[2.75rem] text-base leading-snug",
          )}
        >
          {listing.title[locale]}
        </h3>

        {variant !== "compact" ? (
          <p className="truncate text-sm text-muted-foreground">{location}</p>
        ) : null}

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
    </Link>
  );
}
