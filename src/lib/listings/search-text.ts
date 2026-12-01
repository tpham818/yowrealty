import { getDistrict } from "@/lib/data/districts";
import {
  AMENITY_LABELS,
  KIND_LABELS,
  PROPERTY_TYPE_LABELS,
  VIEW_LABELS,
} from "@/lib/data/taxonomy";
import { normalizeSearchText } from "@/lib/filters/text";
import type { Listing } from "@/types/listing";

/**
 * The full, diacritic-free search document for a listing.
 *
 * Both locales, the district, and the localized taxonomy vocabulary are
 * included so a query in either language matches regardless of the active UI
 * locale. `predicates.ts` uses the same parts for fixture parity tests; the
 * seed and dashboard write it to `listings.search_text`, and a Postgres trigger
 * turns it into `search_vector`.
 */
export function buildListingSearchText(listing: Listing): string {
  const district = getDistrict(listing.address.district);

  const parts: string[] = [
    listing.title.vi,
    listing.title.en,
    listing.description.vi,
    listing.description.en,
    listing.address.street.vi,
    listing.address.street.en,
    listing.address.ward.vi,
    listing.address.ward.en,
    KIND_LABELS[listing.kind].vi,
    KIND_LABELS[listing.kind].en,
    PROPERTY_TYPE_LABELS[listing.propertyType].vi,
    PROPERTY_TYPE_LABELS[listing.propertyType].en,
  ];

  if (district) {
    parts.push(district.name.vi, district.name.en);
  }

  for (const amenity of listing.amenities) {
    parts.push(AMENITY_LABELS[amenity].vi, AMENITY_LABELS[amenity].en);
  }

  for (const view of listing.views) {
    parts.push(VIEW_LABELS[view].vi, VIEW_LABELS[view].en);
  }

  return normalizeSearchText(parts.join(" "));
}
