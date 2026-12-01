import type { Locale } from "@/i18n/routing";
import { formatPriceShort } from "@/lib/format/money";
import { getListingSummary } from "@/lib/listings/summary";
import type { Listing } from "@/types/listing";

/**
 * Price pill text. Buildings use their cheapest available unit with a localized
 * "from" prefix; singles and rentals just show the short price.
 */
export function getMarkerPriceLabel(
  listing: Listing,
  locale: Locale,
  fromLabel?: string,
): string {
  const price = formatPriceShort(
    getListingSummary(listing).minPriceVnd,
    locale,
  );

  return listing.listingType === "building" && fromLabel
    ? `${fromLabel} ${price}`
    : price;
}
