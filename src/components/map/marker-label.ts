import type { Locale } from "@/i18n/routing";
import { formatMarkerPrice } from "@/lib/format/money";
import type { MapListing } from "@/types/listing";

/**
 * Price pill text. Buildings use their cheapest available unit with a localized
 * "from" prefix; singles and rentals just show the short price.
 */
export function getMarkerPriceLabel(
  listing: Pick<MapListing, "listingType" | "summary">,
  locale: Locale,
  fromLabel?: string,
): string {
  const price = formatMarkerPrice(listing.summary.minPriceVnd, locale);

  return listing.listingType === "building" && fromLabel
    ? `${fromLabel} ${price}`
    : price;
}
