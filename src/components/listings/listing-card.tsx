import { BadgeCheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getDistrict } from "@/lib/data/districts";
import { formatPriceShort, formatRentShort } from "@/lib/format/money";
import { isNewListing } from "@/lib/listings/new";
import { getListingSummary } from "@/lib/listings/summary";
import { cn } from "@/lib/utils";
import type { Listing } from "@/types/listing";

import { ListingImageCarousel } from "./listing-image-carousel";
import { ListingTrustBadges } from "./listing-trust-badges";
import { RangeSpecRow, SpecRow } from "./spec-row";

export type ListingCardVariant = "grid" | "list" | "compact";

export interface ListingCardProps {
  listing: Listing;
  locale: Locale;
  variant?: ListingCardVariant;
  /** Preload the image; use it for the first few cards above the fold. */
  priority?: boolean;
  /** Current date from `getListingsNow()`, threaded through from the server. */
  now: Date;
  /** Hovered or selected from the map; darkens the border. */
  highlighted?: boolean;
  /** Selected marker; adds a persistent focus ring. */
  selected?: boolean;
  /**
   * Heading level for the listing title. Results pages go straight from the
   * page `h1` to card titles, while sections keep an `h2` above them.
   */
  headingLevel?: 2 | 3;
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
 * The card is one stretched link over the image and details; the photo
 * carousel controls sit above it so they never trigger navigation.
 */
export function ListingCard({
  listing,
  locale,
  variant = "grid",
  priority = false,
  now,
  highlighted = false,
  selected = false,
  headingLevel = 3,
  className,
}: ListingCardProps) {
  const t = useTranslations("listing");
  const summary = getListingSummary(listing);
  const isBuilding = listing.listingType === "building";
  const isLand = listing.propertyType === "land";
  const isRent = listing.kind === "rent";
  const isNew = isNewListing(listing.listedAt, now);

  const districtName = getDistrict(listing.address.district)?.name;
  const location = [districtName, t("city")].filter(Boolean).join(", ");
  const Heading = headingLevel === 2 ? "h2" : "h3";

  const shortPrice = isRent
    ? formatRentShort(summary.minPriceVnd, locale)
    : formatPriceShort(summary.minPriceVnd, locale);
  const pricePrefix = isBuilding ? `${t("priceFrom")} ` : "";

  return (
    <div
      data-active={selected ? "selected" : highlighted ? "hovered" : undefined}
      className={cn(
        "group relative block overflow-hidden rounded-xl border border-border bg-card text-left transition-shadow focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 hover:shadow-card motion-reduce:transition-none",
        highlighted && "border-ink shadow-card",
        selected &&
          "border-ink shadow-card ring-2 ring-ink ring-offset-2 ring-offset-background",
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      <Link
        href={`/homes/${listing.slug}`}
        aria-current={selected ? "true" : undefined}
        aria-label={listing.title[locale]}
        className="absolute inset-0 z-0 rounded-xl focus-visible:outline-none"
      />

      <ListingImageCarousel
        images={listing.images}
        locale={locale}
        sizes={IMAGE_SIZES[variant]}
        priority={priority}
        className={IMAGE_CLASSES[variant]}
        imageClassName="transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      >
        <div className="absolute top-2 left-2 flex flex-wrap items-start gap-1">
          {isNew ? (
            <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-brand-foreground shadow-sm">
              {t("newBadge")}
            </span>
          ) : null}

          {listing.trust?.verified ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-card/95 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 shadow-sm backdrop-blur-sm">
              <BadgeCheckIcon aria-hidden="true" className="size-3" />
              {t("trust.verified")}
            </span>
          ) : null}

          {summary.unitsAvailable !== undefined ? (
            <span className="rounded-full bg-card/95 px-2 py-0.5 text-[11px] font-semibold text-ink shadow-sm backdrop-blur-sm">
              {t("unitsAvailable", { count: summary.unitsAvailable })}
            </span>
          ) : null}
        </div>
      </ListingImageCarousel>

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

        <Heading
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
        </Heading>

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

        {variant !== "compact" ? (
          <ListingTrustBadges listing={listing} className="mt-auto pt-1" />
        ) : null}
      </div>
    </div>
  );
}
