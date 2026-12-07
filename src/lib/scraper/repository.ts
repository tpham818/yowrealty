import {
  and,
  asc,
  desc,
  eq,
  gt,
  isNotNull,
  isNull,
  lt,
  or,
  sql,
} from "drizzle-orm";

import * as schema from "@/lib/db/schema";
import type { Database } from "@/lib/listings/db-repository";
import { createTrustRepository } from "@/lib/trust/repository";

/** Write-side helpers for the local scraper (YOW-0026). */

const LISTINGS = schema.listings;
const POSTS = schema.listingPosts;
const POSTERS = schema.posters;
const IMAGES = schema.listingImages;
const RUNS = schema.scrapeRuns;

export interface PosterInput {
  source: string;
  externalId: string;
  displayName: string;
  profileUrl: string | null;
}

export interface PostInsert {
  listingId?: string | null;
  posterId: string | null;
  source: string;
  sourceGroupId: string;
  externalPostId: string;
  sourceUrl: string | null;
  postedAt: Date;
  rawText: string;
  rawPayload: Record<string, unknown>;
  extracted: Record<string, unknown>;
  language: string | null;
  kind: string | null;
  priceVnd: number | null;
  areaM2: number | null;
  beds: number | null;
  baths: number | null;
  districtId: string | null;
  ward: string | null;
  street: string | null;
  normalizedStreet: string | null;
  lat: number | null;
  lng: number | null;
  locationConfidence: string;
  imageHashes: string[];
  imageKeys: string[];
  status: string;
  duplicateOfListingId?: string | null;
  duplicateScore?: number | null;
  duplicateReasons?: Record<string, unknown>;
  extractionConfidence?: number | null;
}

export interface ListingInsert {
  slug: string;
  kind: string;
  listingType: "single" | "building";
  propertyType: string;
  districtId: string;
  titleVi: string;
  titleEn: string;
  descriptionVi: string;
  descriptionEn: string;
  street: string;
  ward: string;
  lat: number;
  lng: number;
  listedAt: Date;
  status: "draft" | "published";
  publishedAt: Date | null;
  priceVnd: number | null;
  areaM2: number | null;
  beds: number | null;
  baths: number | null;
  amenities: string[];
  views: string[];
  searchText: string;
  sourceUrl: string | null;
  firstSeenAt: Date | null;
  lastPostedAt: Date | null;
  importReviewStatus: "pending" | "reviewed";
  needsLocationReview: boolean;
  locationConfidence: string;
  outsideArea: boolean;
  extractionConfidence: number | null;
  autoPublished: boolean;
  translationProvider: string | null;
}

export interface ImageInsert {
  storageKey: string;
  originalKey: string;
  width: number;
  height: number;
  blurDataUrl: string;
  altVi: string;
  altEn: string;
  sortOrder: number;
  isCover: boolean;
}

export interface ScrapeRunFinish {
  status: string;
  postsFetched: number;
  postsNew: number;
  offers: number;
  ignored: number;
  published: number;
  drafted: number;
  errors: number;
  errorMessage: string | null;
  cursorBefore: string | null;
  cursorAfter: string | null;
}

export function createScraperRepository(db: Database) {
  async function getOrCreatePoster(input: PosterInput): Promise<string> {
    const [existing] = await db
      .select({ id: POSTERS.id })
      .from(POSTERS)
      .where(
        and(
          eq(POSTERS.source, input.source),
          eq(POSTERS.externalId, input.externalId),
        ),
      )
      .limit(1);

    if (existing) return existing.id;

    const [inserted] = await db
      .insert(POSTERS)
      .values(input)
      .onConflictDoNothing()
      .returning({ id: POSTERS.id });

    if (inserted) return inserted.id;

    const [fallback] = await db
      .select({ id: POSTERS.id })
      .from(POSTERS)
      .where(
        and(
          eq(POSTERS.source, input.source),
          eq(POSTERS.externalId, input.externalId),
        ),
      )
      .limit(1);

    if (!fallback) throw new Error("Could not create or find the poster.");
    return fallback.id;
  }

  async function findPost(
    source: string,
    externalPostId: string,
  ): Promise<{ id: string; listingId: string | null } | null> {
    const [row] = await db
      .select({ id: POSTS.id, listingId: POSTS.listingId })
      .from(POSTS)
      .where(
        and(eq(POSTS.source, source), eq(POSTS.externalPostId, externalPostId)),
      )
      .limit(1);

    return row ?? null;
  }

  async function insertPost(input: PostInsert): Promise<string> {
    const [row] = await db
      .insert(POSTS)
      .values({
        listingId: input.listingId ?? null,
        posterId: input.posterId,
        source: input.source,
        sourceGroupId: input.sourceGroupId,
        externalPostId: input.externalPostId,
        sourceUrl: input.sourceUrl,
        postedAt: input.postedAt,
        rawText: input.rawText,
        rawPayload: input.rawPayload,
        extracted: input.extracted,
        language: input.language,
        kind: input.kind,
        priceVnd: input.priceVnd,
        areaM2: input.areaM2,
        beds: input.beds,
        baths: input.baths,
        districtId: input.districtId,
        ward: input.ward,
        street: input.street,
        normalizedStreet: input.normalizedStreet,
        lat: input.lat,
        lng: input.lng,
        locationConfidence: input.locationConfidence,
        imageHashes: input.imageHashes,
        imageKeys: input.imageKeys,
        status: input.status,
        duplicateOfListingId: input.duplicateOfListingId ?? null,
        duplicateScore: input.duplicateScore ?? null,
        duplicateReasons: input.duplicateReasons ?? {},
        extractionConfidence: input.extractionConfidence ?? null,
      })
      .onConflictDoNothing()
      .returning({ id: POSTS.id });

    if (row) return row.id;

    const existing = await findPost(input.source, input.externalPostId);
    if (!existing)
      throw new Error("Could not insert or find the listing post.");
    return existing.id;
  }

  async function updatePost(
    id: string,
    values: {
      listingId: string | null;
      status: string;
      duplicateOfListingId?: string | null;
      duplicateScore?: number | null;
      duplicateReasons?: Record<string, unknown>;
    },
  ): Promise<void> {
    await db
      .update(POSTS)
      .set({
        listingId: values.listingId,
        status: values.status,
        duplicateOfListingId: values.duplicateOfListingId ?? null,
        duplicateScore: values.duplicateScore ?? null,
        duplicateReasons: values.duplicateReasons ?? {},
        updatedAt: new Date(),
      })
      .where(eq(POSTS.id, id));
  }

  async function insertListing(input: ListingInsert): Promise<string> {
    const [row] = await db
      .insert(LISTINGS)
      .values({
        ...input,
        kind: input.kind,
        listingType: input.listingType,
        propertyType: input.propertyType,
        districtId: input.districtId,
        version: 1,
        featured: false,
      })
      .returning({ id: LISTINGS.id });

    if (!row) throw new Error("Creating a scraped listing returned no row.");
    return row.id;
  }

  async function publishListing(
    listingId: string,
    publishedAt = new Date(),
  ): Promise<void> {
    await db
      .update(LISTINGS)
      .set({
        status: "published",
        publishedAt,
        updatedAt: new Date(),
      })
      .where(eq(LISTINGS.id, listingId));
  }

  async function insertImage(
    listingId: string,
    input: ImageInsert,
  ): Promise<void> {
    await db.insert(IMAGES).values({
      listingId,
      storageKey: input.storageKey,
      originalKey: input.originalKey,
      externalUrl: null,
      unitId: null,
      width: input.width,
      height: input.height,
      blurDataUrl: input.blurDataUrl,
      pending: false,
      altVi: input.altVi,
      altEn: input.altEn,
      sortOrder: input.sortOrder,
      isCover: input.isCover,
    });
  }

  async function takenSlugs(): Promise<Set<string>> {
    const rows = await db.select({ slug: LISTINGS.slug }).from(LISTINGS);
    return new Set(rows.map((row) => row.slug));
  }

  async function recentDedupeCandidates(limit = 2_000) {
    const cutoff = new Date(Date.now() - 180 * 24 * 60 * 60 * 1_000);

    return db
      .select({
        listingId: POSTS.listingId,
        imageHashes: POSTS.imageHashes,
        normalizedStreet: POSTS.normalizedStreet,
        lat: POSTS.lat,
        lng: POSTS.lng,
        postedAt: POSTS.postedAt,
        rawText: POSTS.rawText,
      })
      .from(POSTS)
      .where(and(isNotNull(POSTS.listingId), gt(POSTS.postedAt, cutoff)))
      .orderBy(desc(POSTS.postedAt))
      .limit(limit);
  }

  async function updateListingPriceFloor(
    listingId: string,
    priceVnd: number,
  ): Promise<void> {
    await db
      .update(LISTINGS)
      .set({
        priceVnd: sql`least(coalesce(${LISTINGS.priceVnd}, ${priceVnd}), ${priceVnd})`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(LISTINGS.id, listingId),
          or(
            isNull(LISTINGS.suppressedUntil),
            lt(LISTINGS.suppressedUntil, new Date()),
          ),
        ),
      );
  }

  /**
   * Reposts are ignored while an admin suppression is active, and an old post
   * cannot resurface a listing after its cooldown. Only a post newer than
   * `suppressed_until` advances freshness.
   */
  async function updateListingFreshness(
    listingId: string,
    postedAt: Date,
  ): Promise<void> {
    await db
      .update(LISTINGS)
      .set({
        lastPostedAt: sql`greatest(coalesce(${LISTINGS.lastPostedAt}, ${postedAt}), ${postedAt})`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(LISTINGS.id, listingId),
          or(
            isNull(LISTINGS.suppressedUntil),
            lt(LISTINGS.suppressedUntil, postedAt),
          ),
        ),
      );
  }

  /**
   * Re-select the displayed detail set from the lowest-priced post
   * (tie-break: most recent). No field merging across posts.
   *
   * Titles stay as generated for the property; the post supplies the numeric
   * and address facts plus the translated description recorded on the post.
   */
  async function syncLowestPriceDetails(listingId: string): Promise<void> {
    const [listing] = await db
      .select()
      .from(LISTINGS)
      .where(eq(LISTINGS.id, listingId))
      .limit(1);

    if (!listing) return;
    if (listing.suppressedUntil && listing.suppressedUntil > new Date()) {
      return;
    }

    const [lowest] = await db
      .select({
        priceVnd: POSTS.priceVnd,
        areaM2: POSTS.areaM2,
        beds: POSTS.beds,
        baths: POSTS.baths,
        street: POSTS.street,
        ward: POSTS.ward,
        districtId: POSTS.districtId,
        lat: POSTS.lat,
        lng: POSTS.lng,
        rawText: POSTS.rawText,
        extracted: POSTS.extracted,
      })
      .from(POSTS)
      .where(and(eq(POSTS.listingId, listingId), isNotNull(POSTS.priceVnd)))
      .orderBy(asc(POSTS.priceVnd), desc(POSTS.postedAt))
      .limit(1);

    if (!lowest) return;

    const translated = lowest.extracted.translated as
      { vi?: unknown; en?: unknown } | undefined;
    const descriptionVi =
      typeof translated?.vi === "string" && translated.vi.trim()
        ? translated.vi
        : lowest.rawText;
    const descriptionEn =
      typeof translated?.en === "string" && translated.en.trim()
        ? translated.en
        : listing.descriptionEn;

    await db
      .update(LISTINGS)
      .set({
        priceVnd: lowest.priceVnd,
        minPriceVnd: lowest.priceVnd,
        areaM2: lowest.areaM2 ?? listing.areaM2,
        beds: lowest.beds ?? listing.beds,
        baths: lowest.baths ?? listing.baths,
        street: lowest.street ?? listing.street,
        ward: lowest.ward ?? listing.ward,
        districtId: lowest.districtId ?? listing.districtId,
        lat: lowest.lat ?? listing.lat,
        lng: lowest.lng ?? listing.lng,
        descriptionVi,
        descriptionEn,
        updatedAt: new Date(),
      })
      .where(eq(LISTINGS.id, listingId));
  }

  async function refreshTrust(listingId: string): Promise<void> {
    await createTrustRepository(db).recalculateListing(listingId);
  }

  async function recordDuplicateCandidate(input: {
    listingAId: string;
    listingBId: string;
    imageSimilarity?: number | null;
    streetDistanceM?: number | null;
    reasons?: Record<string, unknown>;
  }): Promise<string | null> {
    return createTrustRepository(db).recordDuplicateCandidate(input);
  }

  async function lastRun(sourceGroupId: string) {
    const [row] = await db
      .select({
        status: RUNS.status,
        cursorAfter: RUNS.cursorAfter,
        startedAt: RUNS.startedAt,
      })
      .from(RUNS)
      .where(eq(RUNS.sourceGroupId, sourceGroupId))
      .orderBy(desc(RUNS.startedAt))
      .limit(1);

    return row ?? null;
  }

  async function createScrapeRun(
    sourceGroupId: string,
    cursorBefore: string | null,
  ): Promise<string> {
    const [row] = await db
      .insert(RUNS)
      .values({ sourceGroupId, cursorBefore, status: "running" })
      .returning({ id: RUNS.id });

    if (!row) throw new Error("Creating a scrape run returned no row.");
    return row.id;
  }

  async function finishScrapeRun(
    id: string,
    values: ScrapeRunFinish,
  ): Promise<void> {
    await db
      .update(RUNS)
      .set({
        ...values,
        finishedAt: new Date(),
      })
      .where(eq(RUNS.id, id));
  }

  return {
    getOrCreatePoster,
    findPost,
    insertPost,
    updatePost,
    insertListing,
    publishListing,
    insertImage,
    takenSlugs,
    recentDedupeCandidates,
    updateListingPriceFloor,
    updateListingFreshness,
    syncLowestPriceDetails,
    refreshTrust,
    recordDuplicateCandidate,
    lastRun,
    createScrapeRun,
    finishScrapeRun,
  };
}

export type ScraperRepository = ReturnType<typeof createScraperRepository>;
