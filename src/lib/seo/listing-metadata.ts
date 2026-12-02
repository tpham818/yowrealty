import type { Metadata } from "next";

import type { Locale } from "@/i18n/routing";
import type { Listing } from "@/types/listing";

import { isIndexingAllowed } from "./indexing";
import { buildMetadata } from "./metadata";

export { isIndexingAllowed } from "./indexing";

const DESCRIPTION_MAX_LENGTH = 160;

/** Trim fixture copy to a metadata-friendly length without cutting mid-word. */
export function truncateDescription(
  value: string,
  maxLength = DESCRIPTION_MAX_LENGTH,
): string {
  if (value.length <= maxLength) {
    return value;
  }

  const clipped = value.slice(0, maxLength - 1);
  const lastSpace = clipped.lastIndexOf(" ");
  const stem = (
    lastSpace > 0 ? clipped.slice(0, lastSpace) : clipped
  ).trimEnd();

  return `${stem}…`;
}

/**
 * Per-listing metadata. The root layout's title template appends
 * `| YOW Realty`, so the title here is the listing title alone. Only published
 * listings reach this function; drafts and archived rows are filtered by the
 * repository before metadata is generated.
 */
export function buildListingMetadata(
  listing: Listing,
  locale: Locale,
): Metadata {
  const publicPath = listing.urlPath ?? listing.slug;
  const path = `/homes/${publicPath}`;
  const cover = listing.images[0];
  const description = truncateDescription(listing.description[locale]);

  return buildMetadata({
    locale,
    title: listing.title[locale],
    description,
    path,
    image: cover ? { url: cover.url, alt: cover.alt[locale] } : undefined,
    robots: isIndexingAllowed() ? undefined : { index: false, follow: false },
  });
}
