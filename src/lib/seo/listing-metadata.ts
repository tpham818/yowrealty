import type { Metadata } from "next";

import type { Locale } from "@/i18n/routing";
import type { Listing } from "@/types/listing";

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

export function isIndexingAllowed(): boolean {
  return process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true";
}

export interface ListingMetadataOptions {
  /** Localized site name, used for Open Graph. */
  siteName: string;
}

/**
 * Per-listing metadata. The root layout's title template appends
 * `| YOW Realty`, so the title here is the listing title alone.
 */
export function buildListingMetadata(
  listing: Listing,
  locale: Locale,
  { siteName }: ListingMetadataOptions,
): Metadata {
  const publicPath = listing.urlPath ?? listing.slug;
  const path = `/${locale}/homes/${publicPath}`;
  const cover = listing.images[0];
  const metadata: Metadata = {
    title: listing.title[locale],
    description: truncateDescription(listing.description[locale]),
    alternates: {
      canonical: path,
      languages: {
        vi: `/vi/homes/${publicPath}`,
        en: `/en/homes/${publicPath}`,
        "x-default": `/vi/homes/${publicPath}`,
      },
    },
    openGraph: {
      type: "website",
      siteName,
      title: listing.title[locale],
      description: truncateDescription(listing.description[locale]),
      url: path,
      locale: locale === "vi" ? "vi_VN" : "en_US",
      alternateLocale: locale === "vi" ? ["en_US"] : ["vi_VN"],
      images: cover
        ? [
            {
              url: cover.url,
              alt: cover.alt[locale],
            },
          ]
        : undefined,
    },
  };

  if (!isIndexingAllowed()) {
    metadata.robots = { index: false, follow: false };
  }

  return metadata;
}
