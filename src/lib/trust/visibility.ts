import { and, eq, gt, isNull, lte, ne, or, type SQL } from "drizzle-orm";

import * as schema from "@/lib/db/schema";

const LISTINGS = schema.listings;

/**
 * SQL mirror of `isPubliclyVisible` in `availability.ts`.
 *
 * Used by every public read: results, maps, detail, similar homes, sitemap and
 * unit paths. Suppressed listings stay hidden through the cooldown, and after
 * it only a post created after `suppressed_until` can surface them again.
 */
export function publicListingCondition(now: Date = new Date()): SQL {
  return and(
    eq(LISTINGS.status, "published"),
    ne(LISTINGS.reviewStatus, "confirmed_fake"),
    isNull(LISTINGS.mergedIntoId),
    or(
      isNull(LISTINGS.suppressedUntil),
      and(
        lte(LISTINGS.suppressedUntil, now),
        gt(LISTINGS.lastPostedAt, LISTINGS.suppressedUntil),
      ),
    ),
  ) as SQL;
}

export function isListingPubliclyVisible(
  row: {
    status: string;
    reviewStatus: string;
    mergedIntoId: string | null;
    suppressedUntil: Date | null;
    lastPostedAt: Date | null;
  },
  now: Date = new Date(),
): boolean {
  if (row.status !== "published") return false;
  if (row.reviewStatus === "confirmed_fake") return false;
  if (row.mergedIntoId !== null) return false;
  if (row.suppressedUntil === null) return true;
  if (row.suppressedUntil > now) return false;

  return row.lastPostedAt !== null && row.lastPostedAt > row.suppressedUntil;
}
