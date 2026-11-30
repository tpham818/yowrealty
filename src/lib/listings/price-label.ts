import type { Locale } from "@/i18n/routing";
import {
  formatPriceRangeShort,
  formatPriceShort,
  formatRentRangeShort,
  formatRentShort,
} from "@/lib/format/money";
import type { Listing } from "@/types/listing";

import { getListingSummary } from "./summary";

/**
 * Compact listing price for detail headers and the photo viewer: `4,2 tỷ` for
 * a single home, or `Từ 2,1 tỷ – 4,6 tỷ` for a building.
 */
export function getListingPriceLabel(
  listing: Listing,
  locale: Locale,
  fromLabel: string,
): string {
  const summary = getListingSummary(listing);
  const isRent = listing.kind === "rent";

  if (listing.listingType === "building") {
    const range = isRent
      ? formatRentRangeShort(summary.minPriceVnd, summary.maxPriceVnd, locale)
      : formatPriceRangeShort(summary.minPriceVnd, summary.maxPriceVnd, locale);

    return `${fromLabel} ${range}`;
  }

  return isRent
    ? formatRentShort(listing.priceVnd, locale)
    : formatPriceShort(listing.priceVnd, locale);
}

/** Compact price for cards/sticky CTAs, using the same From/min rules. */
export function getListingShortPriceLabel(
  listing: Listing,
  locale: Locale,
  fromLabel: string,
): string {
  const summary = getListingSummary(listing);
  const isRent = listing.kind === "rent";
  const price = isRent
    ? formatRentShort(summary.minPriceVnd, locale)
    : formatPriceShort(summary.minPriceVnd, locale);

  return listing.listingType === "building" ? `${fromLabel} ${price}` : price;
}
