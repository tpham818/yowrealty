import "server-only";

import { and, count, desc, eq, gt, isNotNull, isNull } from "drizzle-orm";

import { getDb } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";

/**
 * Read model for the scraper review queue (YOW-0026).
 *
 * Published listings are already public; this queue is a worklist, not an
 * approval gate. Unlinked posts are rows the scraper could not turn into a
 * listing yet (usually missing price/area/district/coordinates).
 */

const LISTINGS = schema.listings;
const POSTS = schema.listingPosts;

export interface ImportQueueListing {
  id: string;
  slug: string;
  titleVi: string;
  titleEn: string;
  status: string;
  districtId: string;
  needsLocationReview: boolean;
  locationConfidence: string;
  outsideArea: boolean;
  extractionConfidence: number | null;
  lastPostedAt: Date | null;
  createdAt: Date;
}

export interface ImportQueuePost {
  id: string;
  listingId: string | null;
  externalPostId: string;
  sourceUrl: string | null;
  postedAt: Date;
  rawText: string;
  street: string | null;
  districtId: string | null;
  locationConfidence: string;
  duplicateScore: number | null;
  extracted: Record<string, unknown>;
}

export interface ImportQueue {
  published: ImportQueueListing[];
  drafts: ImportQueueListing[];
  posts: ImportQueuePost[];
  duplicates: ImportQueuePost[];
  counts: {
    published: number;
    drafts: number;
    posts: number;
  };
}

const listingColumns = {
  id: LISTINGS.id,
  slug: LISTINGS.slug,
  titleVi: LISTINGS.titleVi,
  titleEn: LISTINGS.titleEn,
  status: LISTINGS.status,
  districtId: LISTINGS.districtId,
  needsLocationReview: LISTINGS.needsLocationReview,
  locationConfidence: LISTINGS.locationConfidence,
  outsideArea: LISTINGS.outsideArea,
  extractionConfidence: LISTINGS.extractionConfidence,
  lastPostedAt: LISTINGS.lastPostedAt,
  createdAt: LISTINGS.createdAt,
};

async function listingCount(status: "published" | "draft"): Promise<number> {
  const [row] = await getDb()
    .select({ value: count() })
    .from(LISTINGS)
    .where(
      and(
        eq(LISTINGS.autoPublished, true),
        eq(LISTINGS.status, status),
        eq(LISTINGS.importReviewStatus, "pending"),
      ),
    );

  return Number(row?.value ?? 0);
}

export async function getImportQueue(): Promise<ImportQueue> {
  const db = getDb();

  const [
    published,
    drafts,
    posts,
    duplicates,
    publishedCount,
    draftCount,
    postCount,
  ] = await Promise.all([
      db
        .select(listingColumns)
        .from(LISTINGS)
        .where(
          and(
            eq(LISTINGS.autoPublished, true),
            eq(LISTINGS.status, "published"),
            eq(LISTINGS.importReviewStatus, "pending"),
          ),
        )
        .orderBy(desc(LISTINGS.needsLocationReview), desc(LISTINGS.createdAt))
        .limit(50),
      db
        .select(listingColumns)
        .from(LISTINGS)
        .where(
          and(
            eq(LISTINGS.autoPublished, true),
            eq(LISTINGS.status, "draft"),
            eq(LISTINGS.importReviewStatus, "pending"),
          ),
        )
        .orderBy(desc(LISTINGS.needsLocationReview), desc(LISTINGS.createdAt))
        .limit(50),
      db
        .select({
          id: POSTS.id,
          listingId: POSTS.listingId,
          externalPostId: POSTS.externalPostId,
          sourceUrl: POSTS.sourceUrl,
          postedAt: POSTS.postedAt,
          rawText: POSTS.rawText,
          street: POSTS.street,
          districtId: POSTS.districtId,
          locationConfidence: POSTS.locationConfidence,
          duplicateScore: POSTS.duplicateScore,
          extracted: POSTS.extracted,
        })
        .from(POSTS)
        .where(and(isNull(POSTS.listingId), eq(POSTS.status, "draft")))
        .orderBy(desc(POSTS.postedAt))
        .limit(50),
      db
        .select({
          id: POSTS.id,
          listingId: POSTS.listingId,
          externalPostId: POSTS.externalPostId,
          sourceUrl: POSTS.sourceUrl,
          postedAt: POSTS.postedAt,
          rawText: POSTS.rawText,
          street: POSTS.street,
          districtId: POSTS.districtId,
          locationConfidence: POSTS.locationConfidence,
          duplicateScore: POSTS.duplicateScore,
          extracted: POSTS.extracted,
        })
        .from(POSTS)
        .innerJoin(LISTINGS, eq(POSTS.listingId, LISTINGS.id))
        .where(
          and(
            isNotNull(POSTS.listingId),
            isNotNull(POSTS.duplicateScore),
            gt(POSTS.duplicateScore, 0),
            eq(LISTINGS.importReviewStatus, "pending"),
          ),
        )
        .orderBy(desc(POSTS.postedAt))
        .limit(50),
      listingCount("published"),
      listingCount("draft"),
      db
        .select({ value: count() })
        .from(POSTS)
        .where(and(isNull(POSTS.listingId), eq(POSTS.status, "draft")))
        .then((rows) => Number(rows[0]?.value ?? 0)),
    ]);

  return {
    published,
    drafts,
    posts,
    duplicates,
    counts: {
      published: publishedCount,
      drafts: draftCount,
      posts: postCount,
    },
  };
}

export async function markImportPostReviewed(postId: string): Promise<void> {
  await getDb()
    .update(POSTS)
    .set({ status: "reviewed", updatedAt: new Date() })
    .where(eq(POSTS.id, postId));
}

export async function markImportReviewed(listingId: string): Promise<void> {
  await getDb()
    .update(LISTINGS)
    .set({ importReviewStatus: "reviewed", updatedAt: new Date() })
    .where(eq(LISTINGS.id, listingId));
}

export async function archiveImportedListing(
  listingId: string,
): Promise<string | null> {
  const [row] = await getDb()
    .select({ slug: LISTINGS.slug })
    .from(LISTINGS)
    .where(eq(LISTINGS.id, listingId))
    .limit(1);

  if (!row) return null;

  await getDb()
    .update(LISTINGS)
    .set({
      status: "archived",
      archivedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(LISTINGS.id, listingId));

  return row.slug;
}
