import type { MetadataRoute } from "next";

import { routing } from "@/i18n/routing";
import { getPublishedBlogSlugsCached } from "@/lib/blog/queries";
import {
  getPublishedListingSlugsCached,
  getPublishedUnitPathsCached,
} from "@/lib/listings/queries";
import { isIndexingAllowed } from "@/lib/seo/indexing";
import { absoluteUrl } from "@/lib/seo/site";

/**
 * Localized sitemap. Draft and archived listings are never returned by the
 * repository, so they cannot leak into the sitemap. Published detail pages are
 * included only after the launch indexing gate is opened.
 */
const STATIC_PATHS = [
  "",
  "/buy",
  "/rent",
  "/blog",
  "/faq",
  "/contact",
  "/privacy",
  "/terms",
] as const;

function alternates(path: string) {
  return {
    languages: Object.fromEntries([
      ...routing.locales.map((locale) => [
        locale,
        absoluteUrl(`/${locale}${path}`),
      ]),
      ["x-default", absoluteUrl(`/en${path}`)],
    ] as const),
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const indexingAllowed = isIndexingAllowed();
  const slugs = indexingAllowed ? await getPublishedListingSlugsCached() : [];
  const unitPaths = indexingAllowed ? await getPublishedUnitPathsCached() : [];
  const blogSlugs = indexingAllowed ? await getPublishedBlogSlugsCached() : [];
  const entries: MetadataRoute.Sitemap = [];

  for (const locale of routing.locales) {
    for (const path of STATIC_PATHS) {
      entries.push({
        url: absoluteUrl(`/${locale}${path}`),
        changeFrequency: path === "" ? "daily" : "weekly",
        priority: path === "" ? 1 : 0.8,
        alternates: alternates(path),
      });
    }

    for (const slug of blogSlugs) {
      const path = `/blog/${slug}`;

      entries.push({
        url: absoluteUrl(`/${locale}${path}`),
        changeFrequency: "monthly",
        priority: 0.6,
        alternates: alternates(path),
      });
    }

    for (const slug of slugs) {
      const path = `/homes/${slug}`;

      entries.push({
        url: absoluteUrl(`/${locale}${path}`),
        changeFrequency: "weekly",
        priority: 0.7,
        alternates: alternates(path),
      });
    }

    for (const { slug, unitId } of unitPaths) {
      const path = `/homes/${slug}/units/${unitId}`;

      entries.push({
        url: absoluteUrl(`/${locale}${path}`),
        changeFrequency: "weekly",
        priority: 0.6,
        alternates: alternates(path),
      });
    }
  }

  return entries;
}
