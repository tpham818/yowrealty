import { getDistrict } from "@/lib/data/districts";
import {
  AMENITY_LABELS,
  KIND_LABELS,
  PROPERTY_TYPE_LABELS,
  VIEW_LABELS,
} from "@/lib/data/taxonomy";
import { normalizeSearchText } from "@/lib/filters/text";
import type {
  Amenity,
  DistrictId,
  ListingKind,
  LocalizedText,
  PropertyType,
  ViewId,
} from "@/types/listing";

/**
 * The fields the search document is built from.
 *
 * Deliberately narrower than `Listing` so the dashboard can build search text
 * for a draft (which may be missing publish-only numbers) without pretending
 * it is a complete listing. `Listing` is structurally compatible.
 */
export interface ListingSearchInput {
  kind: ListingKind;
  propertyType: PropertyType;
  title: LocalizedText;
  description: LocalizedText;
  address: {
    street: LocalizedText;
    ward: LocalizedText;
    district: DistrictId;
  };
  amenities: readonly Amenity[];
  views: readonly ViewId[];
}

/**
 * The full, diacritic-free search document for a listing.
 *
 * Both locales, the district, and the localized taxonomy vocabulary are
 * included so a query in either language matches regardless of the active UI
 * locale. `predicates.ts` uses the same parts for fixture parity tests; the
 * seed and dashboard write it to `listings.search_text`, and a Postgres trigger
 * turns it into `search_vector`.
 */
export function buildListingSearchText(listing: ListingSearchInput): string {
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
