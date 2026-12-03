"use client";

import { memo } from "react";
import { useTranslations } from "next-intl";

import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import type { MapListing } from "@/types/listing";

import { getMarkerPriceLabel } from "./marker-label";

export type MarkerState = "default" | "hovered" | "selected";

export interface PriceMarkerProps {
  listing: MapListing;
  locale: Locale;
  state?: MarkerState;
  onSelect?: (id: string) => void;
  onHoverChange?: (id: string | null) => void;
  className?: string;
}

/**
 * Price pill rendered inside a MapLibre marker. It is a real button, so
 * keyboard users can select a listing from the map.
 *
 * At ~40 markers no clustering is needed; add clustering above ~150.
 */
export const PriceMarker = memo(function PriceMarker({
  listing,
  locale,
  state = "default",
  onSelect,
  onHoverChange,
  className,
}: PriceMarkerProps) {
  const t = useTranslations("listing");
  const tMap = useTranslations("filters.map");
  const price = getMarkerPriceLabel(listing, locale, t("priceFrom"));
  const mode = listing.kind === "sale" ? t("mode.sale") : t("mode.rent");
  const label = tMap("markerLabel", {
    title: listing.title[locale],
    price,
    mode,
  });
  const baseClassName = cn(
    "relative z-10 h-8 rounded-full border bg-card px-2.5 text-sm font-semibold whitespace-nowrap text-ink shadow-card transition-[transform,background-color,border-color,color] duration-150 motion-reduce:transition-none",
    state === "default" &&
      "border-border hover:scale-105 hover:border-ink focus-visible:scale-105",
    state === "hovered" && "scale-105 border-ink bg-card",
    state === "selected" &&
      "z-20 scale-105 border-ink bg-ink text-brand-foreground",
    "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none",
    className,
  );

  return (
    <button
      type="button"
      data-marker-state={state}
      aria-label={label}
      onClick={(event) => {
        event.stopPropagation();
        onSelect?.(listing.id);
      }}
      onPointerEnter={() => onHoverChange?.(listing.id)}
      onPointerLeave={() => onHoverChange?.(null)}
      onFocus={() => onHoverChange?.(listing.id)}
      onBlur={() => onHoverChange?.(null)}
      className={baseClassName}
    >
      {price}
    </button>
  );
});
