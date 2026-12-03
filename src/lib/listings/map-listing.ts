import type { Listing, MapListing } from "@/types/listing";

import { getListingSummary } from "./summary";

/** Popup carousels show a short teaser, matching the results card limit. */
const MAP_POPUP_IMAGE_LIMIT = 5;

/**
 * The map renders every matching listing, not just the current page, so strip
 * the full listing down to the fields a marker or popup actually reads.
 */
export function toMapListing(listing: Listing): MapListing {
  return {
    id: listing.id,
    slug: listing.slug,
    kind: listing.kind,
    listingType: listing.listingType,
    propertyType: listing.propertyType,
    title: listing.title,
    address: listing.address,
    coords: listing.coords,
    images: listing.images.slice(0, MAP_POPUP_IMAGE_LIMIT),
    listedAt: listing.listedAt,
    summary: getListingSummary(listing),
  };
}

/**
 * Accept either the current projection or a full listing from an older cached
 * payload. Version skew can hand the client full listings after a deploy; the
 * map should still render instead of crashing on a missing `summary`.
 */
export function ensureMapListing(listing: MapListing | Listing): MapListing {
  return "summary" in listing ? listing : toMapListing(listing);
}
