import type { MetadataRoute } from "next";

import { routing } from "@/i18n/routing";
import {
  getPublishedListingSlugsCached,
  getPublishedUnitPathsCached,
} from "@/lib/listings/queries";
import { absoluteUrl } from "@/lib/seo/site";

/**
 * Localized sitemap. Draft and archived listings are never returned by the
 * repository, so they cannot leak into the sitemap.
 */
const STATIC_PATHS = ["", "/buy", "/rent", "/contact"] as const;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const slugs = await getPublishedListingSlugsCached();
  const unitPaths = await getPublishedUnitPathsCached();
  const entries: MetadataRoute.Sitemap = [];

  for (const locale of routing.locales) {
    for (const path of STATIC_PATHS) {
      entries.push({
        url: absoluteUrl(`/${locale}${path}`),
        changeFrequency: path === "" ? "daily" : "weekly",
        priority: path === "" ? 1 : 0.8,
        alternates: {
          languages: Object.fromEntries(
            routing.locales.map((alternate) => [
              alternate,
              absoluteUrl(`/${alternate}${path}`),
            ]),
          ),
        },
      });
    }

    for (const slug of slugs) {
      const path = `/${locale}/homes/${slug}`;

      entries.push({
        url: absoluteUrl(path),
        changeFrequency: "weekly",
        priority: 0.7,
        alternates: {
          languages: Object.fromEntries(
            routing.locales.map((alternate) => [
              alternate,
              absoluteUrl(`/${alternate}/homes/${slug}`),
            ]),
          ),
        },
      });
    }

    for (const { slug, unitId } of unitPaths) {
      const unitPath = `/${locale}/homes/${slug}/units/${unitId}`;

      entries.push({
        url: absoluteUrl(unitPath),
        changeFrequency: "weekly",
        priority: 0.6,
        alternates: {
          languages: Object.fromEntries(
            routing.locales.map((alternate) => [
              alternate,
              absoluteUrl(`/${alternate}/homes/${slug}/units/${unitId}`),
            ]),
          ),
        },
      });
    }
  }

  return entries;
}
