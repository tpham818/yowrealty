import "server-only";

import { revalidatePath, revalidateTag } from "next/cache";

import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import { refreshListingSummary } from "@/lib/db/maintenance";
import { absoluteUrl } from "@/lib/seo/site";
import { routing } from "@/i18n/routing";

import { LISTINGS_TAG, listingTag } from "./cache";

/**
 * Single invalidation hook for listing writes (YOW-0015 calls this after
 * publish/unpublish/archive).
 *
 * Order matters:
 * 1. refresh `listing_summary` so the query sees the change;
 * 2. expire tagged data caches;
 * 3. revalidate the affected routes;
 * 4. purge Cloudflare's HTML cache for those URLs.
 *
 * The Cloudflare purge is best effort: a failed purge must not make a
 * successful database write look failed. Fixing it is a cache-freshness issue,
 * not a data-loss one; the tag/route revalidation still refreshes Vercel.
 */
export interface RevalidateListingOptions {
  /** Listing slug, so its detail page and tag are invalidated too. */
  slug?: string;
}

function revalidatedPaths(slug?: string): string[] {
  const paths = new Set<string>(["/sitemap.xml"]);

  for (const locale of routing.locales) {
    paths.add(`/${locale}`);
    paths.add(`/${locale}/buy`);
    paths.add(`/${locale}/rent`);

    if (slug) {
      paths.add(`/${locale}/homes/${slug}`);
    }
  }

  return [...paths];
}

async function purgeCloudflare(paths: readonly string[]): Promise<void> {
  const zoneId = process.env.CLOUDFLARE_ZONE_ID?.trim();
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();

  if (!zoneId || !token) {
    return;
  }

  try {
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/zones/${zoneId}/purge_cache`,
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          files: paths.map((path) => absoluteUrl(path)),
        }),
        // Never let a slow Cloudflare API hold an admin write open.
        signal: AbortSignal.timeout(5_000),
      },
    );

    if (!response.ok) {
      console.error(
        `Cloudflare cache purge failed (${response.status}):`,
        await response.text(),
      );
    }
  } catch (error) {
    console.error("Cloudflare cache purge request failed:", error);
  }
}

export async function revalidateListings(
  options: RevalidateListingOptions = {},
): Promise<void> {
  if (isDatabaseConfigured()) {
    await refreshListingSummary(getDb());
  }

  revalidateTag(LISTINGS_TAG, "max");

  if (options.slug) {
    revalidateTag(listingTag(options.slug), "max");
  }

  const paths = revalidatedPaths(options.slug);

  for (const path of paths) {
    revalidatePath(path);
  }

  // Unit pages live under the building, so a building write can change any of
  // them (price, status, photos). Invalidate the whole nested route pattern.
  for (const locale of routing.locales) {
    revalidatePath(`/${locale}/homes/[slug]/units/[unitId]`, "page");
  }

  await purgeCloudflare(paths);
}
