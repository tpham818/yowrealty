import { useTranslations } from "next-intl";

import { RemoteImage } from "@/components/media/remote-image";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getDistrict } from "@/lib/data/districts";
import {
  formatPrice,
  formatPriceShort,
  formatRent,
  formatRentShort,
} from "@/lib/format/money";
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
  list: "flex flex-col md:grid md:grid-cols-[40%_1fr]",
  compact: "flex items-center gap-3 p-2",
};

const IMAGE_CLASSES: Record<ListingCardVariant, string> = {
  grid: "aspect-[4/3] w-full",
  list: "aspect-[4/3] w-full md:aspect-auto md:h-full md:min-h-[180px]",
  compact: "size-22 shrink-0 rounded-md",
};

const IMAGE_SIZES: Record<ListingCardVariant, string> = {
  grid: "(min-width: 1280px) 25vw, (min-width: 768px) 50vw, 100vw",
  list: "(min-width: 1024px) 16vw, (min-width: 768px) 40vw, 100vw",
  compact: "88px",
};

const CONTENT_CLASSES: Record<ListingCardVariant, string> = {
  grid: "gap-2 p-4 md:p-5",
  list: "gap-2 p-4 md:p-5",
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
  const fullPrice = isRent
    ? formatRent(summary.minPriceVnd, locale)
    : formatPrice(summary.minPriceVnd, locale);
  const pricePrefix = isBuilding ? `${t("priceFrom")} ` : "";

  const modeLabel = listing.kind === "sale" ? t("mode.sale") : t("mode.rent");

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

        {isNew ? (
          <span className="absolute top-2 left-2 rounded-full bg-highlight px-2 py-0.5 text-[11px] font-semibold text-highlight-foreground shadow-sm">
            {t("newBadge")}
          </span>
        ) : null}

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
        <div className="flex items-start justify-between gap-2">
          <p
            className={cn(
              "font-semibold tracking-tight text-ink tabular-nums",
              variant === "compact" ? "text-sm" : "text-lg",
            )}
          >
            {variant === "list" && !isBuilding ? (
              <>
                <span className="lg:hidden">{shortPrice}</span>
                <span className="hidden lg:inline">{fullPrice}</span>
              </>
            ) : (
              <>
                {pricePrefix}
                {shortPrice}
              </>
            )}
          </p>

          {variant !== "compact" ? (
            <Badge
              variant="secondary"
              className={cn(
                "shrink-0 border-transparent px-2 py-0.5 text-[11px] font-semibold",
                listing.kind === "sale"
                  ? "bg-brand text-brand-foreground"
                  : "bg-accent text-accent-foreground",
              )}
            >
              {modeLabel}
            </Badge>
          ) : null}
        </div>

        <h3
          className={cn(
            "line-clamp-2 font-medium text-ink",
            variant === "compact"
              ? "text-sm leading-snug"
              : "min-h-[2.75rem] text-base leading-snug",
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

        {summary.unitsAvailable !== undefined ? (
          <p className="w-fit rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {t("unitsAvailable", { count: summary.unitsAvailable })}
          </p>
        ) : null}
      </div>
    </Link>
  );
}
