import type { Locale } from "@/i18n/routing";
import { getDistrict } from "@/lib/data/districts";
import type { Listing } from "@/types/listing";

export interface ListingBreadcrumb {
  name: string;
  /** Locale-relative path; the navigation Link adds the locale prefix. */
  href: string;
}

/**
 * `Mua nhà / Ngũ Hành Sơn / [title]` (or the rent equivalent). The district
 * step deep-links into the results page's text search because the URL filter
 * schema has no district key.
 */
export function getListingBreadcrumbs(
  listing: Listing,
  locale: Locale,
  kindLabel: string,
): ListingBreadcrumb[] {
  const kindPath = listing.kind === "sale" ? "/buy" : "/rent";
  const district = getDistrict(listing.address.district);
  const districtName = district?.name[locale];
  const items: ListingBreadcrumb[] = [{ name: kindLabel, href: kindPath }];

  if (districtName) {
    items.push({
      name: districtName,
      href: `${kindPath}?q=${encodeURIComponent(districtName)}`,
    });
  }

  items.push({ name: listing.title[locale], href: `/homes/${listing.slug}` });

  return items;
}
