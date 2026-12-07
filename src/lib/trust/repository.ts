import {
  and,
  count,
  desc,
  eq,
  gt,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import * as schema from "@/lib/db/schema";
import type { Database } from "@/lib/listings/db-repository";

import { computeAvailability, daysBetween, seasonFor } from "./availability";
import {
  resolveTrustConfig,
  type TrustConfig,
  type TrustConfigOverrides,
} from "./config";
import {
  computeFakeness,
  type FakenessLevel,
  type ReviewStatus,
} from "./fakeness";
import { publicListingCondition } from "./visibility";

/**
 * YOW-0025 read/write model: freshness, availability, fakeness, reports,
 * suppression and duplicate review.
 *
 * The public query layer never reads posters; it reads the listing-level
 * columns this module maintains. Admin-only screens use the queue readers and
 * every mutation appends a `moderation_actions` row.
 */

const LISTINGS = schema.listings;
const POSTS = schema.listingPosts;
const POSTERS = schema.posters;
const REPORTS = schema.listingReports;
const REPORTERS = schema.reporters;
const ACTIONS = schema.moderationActions;
const CANDIDATES = schema.duplicateCandidates;
const STATS = schema.districtListingStats;

const CITY_SCOPE = "__city__";
const DAY_MS = 24 * 60 * 60 * 1_000;

export type DuplicateCategory =
  "fake" | "unavailable" | "wrong_info" | "duplicate";

export interface TrustSnapshot {
  id: string;
  slug: string;
  firstSeenAt: Date | null;
  lastPostedAt: Date | null;
  expectedListedDays: number | null;
  expectedListedOverrideDays: number | null;
  listingMultiplier: number;
  availabilityScore: number;
  reviewStatus: ReviewStatus;
  reportsLocked: boolean;
  suppressedUntil: Date | null;
  suppressedReason: string | null;
  availabilityCheckedAt: Date | null;
  availabilitySnoozedUntil: Date | null;
  minPriceVnd: number | null;
  mergedIntoId: string | null;
  fakenessLevel: FakenessLevel;
  validFakeReports: number;
  validUnavailableReports: number;
  posterFlags: boolean[];
  availabilityStale: boolean;
}

export interface AvailabilityQueueItem {
  id: string;
  slug: string;
  titleVi: string;
  titleEn: string;
  districtId: string;
  kind: string;
  lastPostedAt: Date | null;
  expectedListedDays: number | null;
  daysSincePosted: number;
  ratio: number;
  availabilityScore: number;
  fakenessLevel: string;
  validUnavailableReports: number;
}

export interface FakeQueueItem {
  id: string;
  slug: string;
  titleVi: string;
  titleEn: string;
  status: string;
  reviewStatus: string;
  reportsLocked: boolean;
  validFakeReports: number;
  posterCount: number;
  allPostersFake: boolean;
  lastPostedAt: Date | null;
}

export interface DuplicateQueueItem {
  id: string;
  imageSimilarity: number | null;
  streetDistanceM: number | null;
  reasons: Record<string, unknown>;
  createdAt: Date;
  listingAId: string;
  listingASlug: string;
  listingATitleVi: string;
  listingAPrice: number | null;
  listingBId: string;
  listingBSlug: string;
  listingBTitleVi: string;
  listingBPrice: number | null;
}

export interface PosterQueueItem {
  id: string;
  source: string;
  displayName: string;
  profileUrl: string | null;
  isFake: boolean;
  postCount: number;
  listingCount: number;
}

export interface ReportQueueItem {
  id: string;
  listingId: string;
  listingSlug: string;
  listingTitleVi: string;
  reporterEmail: string;
  category: string;
  status: string;
  createdAt: Date;
}

export interface SuppressionItem {
  id: string;
  slug: string;
  titleVi: string;
  suppressedUntil: Date | null;
  suppressedReason: string | null;
  lastPostedAt: Date | null;
}

export interface ModerationActionItem {
  id: number;
  targetType: string;
  targetId: string;
  action: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export interface TrustCounts {
  stale: number;
  fakeQueue: number;
  reports: number;
  suppressed: number;
  duplicates: number;
  fakePosters: number;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;

  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  return sorted.length % 2 === 0
    ? (sorted[middle - 1]! + sorted[middle]!) / 2
    : sorted[middle]!;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function createTrustRepository(
  db: Database,
  configOverrides: TrustConfigOverrides = {},
) {
  const config: TrustConfig = resolveTrustConfig(configOverrides);

  async function readStat(
    scope: string,
    season: "high" | "low",
  ): Promise<{ medianDays: number; sampleSize: number } | null> {
    const [row] = await db
      .select({
        medianDays: STATS.medianDays,
        sampleSize: STATS.sampleSize,
      })
      .from(STATS)
      .where(and(eq(STATS.scope, scope), eq(STATS.season, season)))
      .limit(1);

    return row ?? null;
  }

  /** District median with city and configured-default fallbacks. */
  async function baseExpectedDays(
    districtId: string,
    now: Date,
  ): Promise<number> {
    const season = seasonFor(now);

    const district = await readStat(districtId, season);
    if (district && district.sampleSize >= config.districtMedianMinSample) {
      return district.medianDays;
    }

    const city = await readStat(CITY_SCOPE, season);
    if (city && city.sampleSize >= config.districtMedianMinSample) {
      return city.medianDays;
    }

    return config.districtMedianFallbackDays;
  }

  async function posterFlags(listingId: string): Promise<boolean[]> {
    const rows = await db
      .selectDistinct({ isFake: POSTERS.isFake })
      .from(POSTS)
      .innerJoin(POSTERS, eq(POSTERS.id, POSTS.posterId))
      .where(eq(POSTS.listingId, listingId));

    return rows.map((row) => row.isFake);
  }

  async function reportCounts(
    listingId: string,
  ): Promise<{ fake: number; unavailable: number }> {
    const rows = await db
      .select({ category: REPORTS.category, value: count() })
      .from(REPORTS)
      .where(and(eq(REPORTS.listingId, listingId), eq(REPORTS.status, "valid")))
      .groupBy(REPORTS.category);

    let fake = 0;
    let unavailable = 0;

    for (const row of rows) {
      if (row.category === "fake") fake = Number(row.value);
      if (row.category === "unavailable") unavailable = Number(row.value);
    }

    return { fake, unavailable };
  }

  async function minPostPrice(listingId: string): Promise<number | null> {
    const [row] = await db
      .select({ value: sql<string | null>`min(${POSTS.priceVnd})` })
      .from(POSTS)
      .where(and(eq(POSTS.listingId, listingId), isNotNull(POSTS.priceVnd)));

    return row?.value === null || row?.value === undefined
      ? null
      : Number(row.value);
  }

  /**
   * Recompute and store one listing's derived trust columns.
   *
   * `lastPostedAt` and `firstSeenAt` are copied from the source posts by the
   * scraper. The per-listing multiplier is derived from the frozen interval
   * between them, so it does not drift while a listing simply ages.
   */
  async function recalculateListing(
    listingId: string,
    now: Date = new Date(),
    expectedDays?: number,
  ): Promise<TrustSnapshot | null> {
    const [listing] = await db
      .select()
      .from(LISTINGS)
      .where(eq(LISTINGS.id, listingId))
      .limit(1);

    if (!listing) return null;

    const firstSeenAt = listing.firstSeenAt ?? listing.listedAt;
    const lastPostedAt = listing.lastPostedAt ?? listing.listedAt;
    const baseDays =
      expectedDays ?? (await baseExpectedDays(listing.districtId, now));
    const availability = computeAvailability({
      firstSeenAt,
      lastPostedAt,
      now,
      districtMedianDays: baseDays,
      overrideDays: listing.expectedListedOverrideDays,
      config,
    });

    const poster = await posterFlags(listingId);
    const reports = await reportCounts(listingId);
    const fakeness = computeFakeness({
      reviewStatus: listing.reviewStatus as ReviewStatus,
      posterFlags: poster,
      validFakeReports: reports.fake,
      config,
    });
    const minPrice =
      (await minPostPrice(listingId)) ?? listing.priceVnd ?? null;

    await db
      .update(LISTINGS)
      .set({
        firstSeenAt: listing.firstSeenAt ?? firstSeenAt,
        lastPostedAt: listing.lastPostedAt ?? lastPostedAt,
        expectedListedDays: availability.expectedListedDays,
        listingMultiplier: availability.listingMultiplier,
        availabilityScore: availability.availabilityScore,
        fakenessLevel: fakeness,
        validFakeReports: reports.fake,
        validUnavailableReports: reports.unavailable,
        minPriceVnd: minPrice,
        updatedAt: new Date(),
      })
      .where(eq(LISTINGS.id, listingId));

    return {
      id: listing.id,
      slug: listing.slug,
      firstSeenAt: listing.firstSeenAt ?? firstSeenAt,
      lastPostedAt: listing.lastPostedAt ?? lastPostedAt,
      expectedListedDays: availability.expectedListedDays,
      expectedListedOverrideDays: listing.expectedListedOverrideDays,
      listingMultiplier: availability.listingMultiplier,
      availabilityScore: availability.availabilityScore,
      reviewStatus: listing.reviewStatus as ReviewStatus,
      reportsLocked: listing.reportsLocked,
      suppressedUntil: listing.suppressedUntil,
      suppressedReason: listing.suppressedReason,
      availabilityCheckedAt: listing.availabilityCheckedAt,
      availabilitySnoozedUntil: listing.availabilitySnoozedUntil,
      minPriceVnd: minPrice,
      mergedIntoId: listing.mergedIntoId,
      fakenessLevel: fakeness,
      validFakeReports: reports.fake,
      validUnavailableReports: reports.unavailable,
      posterFlags: poster,
      availabilityStale: availability.stale,
    };
  }

  /** Recompute every published listing; used by the daily scheduled job. */
  async function recalculateAll(
    now: Date = new Date(),
  ): Promise<{ listings: number; stats: number }> {
    const stats = await recalculateDistrictMedians(now);
    const rows = await db
      .select({ id: LISTINGS.id, districtId: LISTINGS.districtId })
      .from(LISTINGS)
      .where(
        and(eq(LISTINGS.status, "published"), isNull(LISTINGS.mergedIntoId)),
      );

    const byDistrict = new Map<string, number>();
    for (const district of new Set(rows.map((row) => row.districtId))) {
      byDistrict.set(district, await baseExpectedDays(district, now));
    }

    for (const row of rows) {
      await recalculateListing(row.id, now, byDistrict.get(row.districtId));
    }

    return { listings: rows.length, stats };
  }

  /**
   * Recompute per-district and city completion medians.
   *
   * A spell is complete when the listing was archived, an admin confirmed it
   * unavailable, or no new post has appeared for the configured threshold.
   * Still-active (censored) spells are excluded.
   */
  async function recalculateDistrictMedians(
    now: Date = new Date(),
  ): Promise<number> {
    const rows = await db
      .select({
        districtId: LISTINGS.districtId,
        firstSeenAt: LISTINGS.firstSeenAt,
        lastPostedAt: LISTINGS.lastPostedAt,
        status: LISTINGS.status,
        suppressedReason: LISTINGS.suppressedReason,
      })
      .from(LISTINGS)
      .where(
        and(isNotNull(LISTINGS.firstSeenAt), isNotNull(LISTINGS.lastPostedAt)),
      );

    const groups = new Map<string, number[]>();
    const city: number[] = [];

    for (const row of rows) {
      if (!row.firstSeenAt || !row.lastPostedAt) continue;

      const completed =
        row.status === "archived" ||
        row.suppressedReason === "unavailable" ||
        daysBetween(row.lastPostedAt, now) >= config.completedSpellDays;
      if (!completed) continue;

      const spell = daysBetween(row.firstSeenAt, row.lastPostedAt);
      if (!Number.isFinite(spell) || spell < 0) continue;

      city.push(spell);
      const key = `${row.districtId}:${seasonFor(row.lastPostedAt)}`;
      const group = groups.get(key) ?? [];
      group.push(spell);
      groups.set(key, group);
    }

    const values: {
      scope: string;
      season: "high" | "low";
      medianDays: number;
      sampleSize: number;
    }[] = [];

    for (const [key, spells] of groups) {
      const [districtId, season] = key.split(":") as [string, "high" | "low"];
      const value = median(spells);
      if (value !== null) {
        values.push({
          scope: districtId,
          season,
          medianDays: round1(value),
          sampleSize: spells.length,
        });
      }
    }

    for (const season of ["high", "low"] as const) {
      const spells = rows
        .filter(
          (row) =>
            row.firstSeenAt &&
            row.lastPostedAt &&
            seasonFor(row.lastPostedAt) === season,
        )
        .map((row) => daysBetween(row.firstSeenAt!, row.lastPostedAt!))
        .filter((value) => Number.isFinite(value) && value >= 0);
      const value = median(spells);

      if (value !== null) {
        values.push({
          scope: CITY_SCOPE,
          season,
          medianDays: round1(value),
          sampleSize: spells.length,
        });
      }
    }

    for (const value of values) {
      await db
        .insert(STATS)
        .values({ ...value, computedAt: new Date() })
        .onConflictDoUpdate({
          target: [STATS.scope, STATS.season],
          set: {
            medianDays: value.medianDays,
            sampleSize: value.sampleSize,
            computedAt: new Date(),
          },
        });
    }

    return values.length;
  }

  async function logAction(input: {
    targetType: "listing" | "poster";
    targetId: string;
    action: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    await db.insert(ACTIONS).values({
      targetType: input.targetType,
      targetId: input.targetId,
      action: input.action,
      metadata: input.metadata ?? {},
    });
  }

  async function getListingRow(listingId: string) {
    const [row] = await db
      .select()
      .from(LISTINGS)
      .where(eq(LISTINGS.id, listingId))
      .limit(1);

    return row ?? null;
  }

  async function verifyReal(listingId: string): Promise<void> {
    const before = await getListingRow(listingId);
    if (!before) return;

    await db
      .update(LISTINGS)
      .set({
        reviewStatus: "verified_real",
        reportsLocked: true,
        fakenessLevel: "green",
        updatedAt: new Date(),
      })
      .where(eq(LISTINGS.id, listingId));

    await logAction({
      targetType: "listing",
      targetId: listingId,
      action: "verify_real",
      metadata: { before: { reviewStatus: before.reviewStatus } },
    });
    await recalculateListing(listingId);
  }

  async function confirmFake(listingId: string): Promise<void> {
    const before = await getListingRow(listingId);
    if (!before) return;

    await db
      .update(LISTINGS)
      .set({
        reviewStatus: "confirmed_fake",
        fakenessLevel: "red",
        updatedAt: new Date(),
      })
      .where(eq(LISTINGS.id, listingId));

    await logAction({
      targetType: "listing",
      targetId: listingId,
      action: "confirm_fake",
      metadata: { before: { reviewStatus: before.reviewStatus } },
    });
  }

  async function confirmUnavailable(
    listingId: string,
    now: Date = new Date(),
  ): Promise<void> {
    const before = await getListingRow(listingId);
    if (!before) return;

    const until = new Date(now.getTime() + config.suppressionDays * DAY_MS);

    await db
      .update(LISTINGS)
      .set({
        suppressedUntil: until,
        suppressedReason: "unavailable",
        availabilityCheckedAt: now,
        updatedAt: new Date(),
      })
      .where(eq(LISTINGS.id, listingId));

    await logAction({
      targetType: "listing",
      targetId: listingId,
      action: "confirm_unavailable",
      metadata: {
        before: { suppressedUntil: before.suppressedUntil },
        after: { suppressedUntil: until },
      },
    });
  }

  async function clearReview(listingId: string): Promise<void> {
    const before = await getListingRow(listingId);
    if (!before) return;

    await db
      .update(LISTINGS)
      .set({
        reviewStatus: "unreviewed",
        reportsLocked: false,
        updatedAt: new Date(),
      })
      .where(eq(LISTINGS.id, listingId));

    await logAction({
      targetType: "listing",
      targetId: listingId,
      action: "clear_review",
      metadata: { before: { reviewStatus: before.reviewStatus } },
    });
    await recalculateListing(listingId);
  }

  async function confirmAvailable(
    listingId: string,
    options: { overrideDays?: number | null; now?: Date } = {},
  ): Promise<void> {
    const now = options.now ?? new Date();
    const before = await getListingRow(listingId);
    if (!before) return;

    await db
      .update(LISTINGS)
      .set({
        availabilityCheckedAt: now,
        availabilitySnoozedUntil: new Date(
          now.getTime() + config.availabilitySnoozeDays * DAY_MS,
        ),
        expectedListedOverrideDays:
          options.overrideDays && options.overrideDays > 0
            ? options.overrideDays
            : before.expectedListedOverrideDays,
        updatedAt: new Date(),
      })
      .where(eq(LISTINGS.id, listingId));

    await logAction({
      targetType: "listing",
      targetId: listingId,
      action: "confirm_available",
      metadata: {
        overrideDays: options.overrideDays ?? null,
        snoozedDays: config.availabilitySnoozeDays,
      },
    });
    await recalculateListing(listingId, now);
  }

  async function setExpectedDays(
    listingId: string,
    days: number | null,
  ): Promise<void> {
    const before = await getListingRow(listingId);
    if (!before) return;

    await db
      .update(LISTINGS)
      .set({
        expectedListedOverrideDays: days !== null && days > 0 ? days : null,
        updatedAt: new Date(),
      })
      .where(eq(LISTINGS.id, listingId));

    await logAction({
      targetType: "listing",
      targetId: listingId,
      action: "adjust_expected_days",
      metadata: {
        before: before.expectedListedOverrideDays,
        after: days,
      },
    });
    await recalculateListing(listingId);
  }

  async function clearSuppression(listingId: string): Promise<void> {
    const before = await getListingRow(listingId);
    if (!before) return;

    await db
      .update(LISTINGS)
      .set({
        suppressedUntil: null,
        suppressedReason: null,
        availabilityCheckedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(LISTINGS.id, listingId));

    await logAction({
      targetType: "listing",
      targetId: listingId,
      action: "clear_suppression",
      metadata: { before: { suppressedUntil: before.suppressedUntil } },
    });
    await recalculateListing(listingId);
  }

  async function extendSuppression(
    listingId: string,
    days: number = config.suppressionDays,
    now: Date = new Date(),
  ): Promise<void> {
    const until = new Date(now.getTime() + days * DAY_MS);

    await db
      .update(LISTINGS)
      .set({
        suppressedUntil: until,
        suppressedReason: "unavailable",
        updatedAt: new Date(),
      })
      .where(eq(LISTINGS.id, listingId));

    await logAction({
      targetType: "listing",
      targetId: listingId,
      action: "extend_suppression",
      metadata: { days, until },
    });
  }

  async function invalidateReport(reportId: string): Promise<void> {
    const [report] = await db
      .select({ listingId: REPORTS.listingId, status: REPORTS.status })
      .from(REPORTS)
      .where(eq(REPORTS.id, reportId))
      .limit(1);

    if (!report) return;

    await db
      .update(REPORTS)
      .set({ status: "invalid" })
      .where(eq(REPORTS.id, reportId));

    await logAction({
      targetType: "listing",
      targetId: report.listingId,
      action: "invalidate_report",
      metadata: { reportId, before: { status: report.status } },
    });
    await recalculateListing(report.listingId);
  }

  async function setPosterFake(
    posterId: string,
    isFake: boolean,
  ): Promise<void> {
    const [poster] = await db
      .select()
      .from(POSTERS)
      .where(eq(POSTERS.id, posterId))
      .limit(1);

    if (!poster) return;

    await db
      .update(POSTERS)
      .set({ isFake, updatedAt: new Date() })
      .where(eq(POSTERS.id, posterId));

    const listings = await db
      .selectDistinct({ listingId: POSTS.listingId })
      .from(POSTS)
      .where(eq(POSTS.posterId, posterId));

    await logAction({
      targetType: "poster",
      targetId: posterId,
      action: isFake ? "poster_fake" : "poster_real",
      metadata: {
        before: { isFake: poster.isFake },
        listingIds: listings.map((row) => row.listingId).filter(Boolean),
      },
    });

    for (const row of listings) {
      if (row.listingId) await recalculateListing(row.listingId);
    }
  }

  async function recordDuplicateCandidate(input: {
    listingAId: string;
    listingBId: string;
    imageSimilarity?: number | null;
    streetDistanceM?: number | null;
    reasons?: Record<string, unknown>;
  }): Promise<string | null> {
    if (input.listingAId === input.listingBId) return null;

    const [existing] = await db
      .select({ id: CANDIDATES.id })
      .from(CANDIDATES)
      .where(
        and(
          eq(CANDIDATES.status, "pending"),
          or(
            and(
              eq(CANDIDATES.listingAId, input.listingAId),
              eq(CANDIDATES.listingBId, input.listingBId),
            ),
            and(
              eq(CANDIDATES.listingAId, input.listingBId),
              eq(CANDIDATES.listingBId, input.listingAId),
            ),
          ),
        ),
      )
      .limit(1);

    if (existing) return existing.id;

    const [row] = await db
      .insert(CANDIDATES)
      .values({
        listingAId: input.listingAId,
        listingBId: input.listingBId,
        imageSimilarity: input.imageSimilarity ?? null,
        streetDistanceM: input.streetDistanceM ?? null,
        reasons: input.reasons ?? {},
      })
      .returning({ id: CANDIDATES.id });

    return row?.id ?? null;
  }

  async function chooseSurvivor(
    listingAId: string,
    listingBId: string,
  ): Promise<string> {
    const a = await getListingRow(listingAId);
    const b = await getListingRow(listingBId);

    if (!a) return listingBId;
    if (!b) return listingAId;

    const aPrice = a.minPriceVnd ?? (await minPostPrice(a.id)) ?? Infinity;
    const bPrice = b.minPriceVnd ?? (await minPostPrice(b.id)) ?? Infinity;

    if (aPrice !== bPrice) return aPrice < bPrice ? a.id : b.id;

    const aPosted = a.lastPostedAt?.getTime() ?? 0;
    const bPosted = b.lastPostedAt?.getTime() ?? 0;

    return aPosted >= bPosted ? a.id : b.id;
  }

  async function mergeDuplicate(
    candidateId: string,
    survivorId?: string,
  ): Promise<{ survivorId: string; mergedId: string } | null> {
    const [candidate] = await db
      .select()
      .from(CANDIDATES)
      .where(
        and(eq(CANDIDATES.id, candidateId), eq(CANDIDATES.status, "pending")),
      )
      .limit(1);

    if (!candidate) return null;

    const survivor =
      survivorId ??
      (await chooseSurvivor(candidate.listingAId, candidate.listingBId));
    if (
      survivor !== candidate.listingAId &&
      survivor !== candidate.listingBId
    ) {
      return null;
    }

    const merged =
      survivor === candidate.listingAId
        ? candidate.listingBId
        : candidate.listingAId;

    await db
      .update(POSTS)
      .set({ listingId: survivor, updatedAt: new Date() })
      .where(eq(POSTS.listingId, merged));

    await db
      .update(LISTINGS)
      .set({
        mergedIntoId: survivor,
        suppressedUntil: new Date(),
        suppressedReason: "duplicate",
        status: "archived",
        archivedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(LISTINGS.id, merged));

    await db
      .update(CANDIDATES)
      .set({ status: "merged", reviewedAt: new Date() })
      .where(eq(CANDIDATES.id, candidateId));

    await logAction({
      targetType: "listing",
      targetId: survivor,
      action: "merge",
      metadata: { mergedId: merged, candidateId },
    });
    await recalculateListing(survivor);

    return { survivorId: survivor, mergedId: merged };
  }

  async function rejectDuplicate(candidateId: string): Promise<void> {
    const [candidate] = await db
      .select({
        listingAId: CANDIDATES.listingAId,
        listingBId: CANDIDATES.listingBId,
      })
      .from(CANDIDATES)
      .where(eq(CANDIDATES.id, candidateId))
      .limit(1);

    if (!candidate) return;

    await db
      .update(CANDIDATES)
      .set({ status: "rejected", reviewedAt: new Date() })
      .where(eq(CANDIDATES.id, candidateId));

    await logAction({
      targetType: "listing",
      targetId: candidate.listingAId,
      action: "reject_duplicate",
      metadata: { candidateId, listingBId: candidate.listingBId },
    });
  }

  async function getListingTrust(
    listingId: string,
  ): Promise<TrustSnapshot | null> {
    const row = await getListingRow(listingId);
    if (!row) return null;

    const poster = await posterFlags(listingId);
    const reports = await reportCounts(listingId);
    const lastPostedAt = row.lastPostedAt ?? row.listedAt;
    const expected = row.expectedListedDays;

    return {
      id: row.id,
      slug: row.slug,
      firstSeenAt: row.firstSeenAt,
      lastPostedAt: row.lastPostedAt,
      expectedListedDays: expected,
      expectedListedOverrideDays: row.expectedListedOverrideDays,
      listingMultiplier: row.listingMultiplier,
      availabilityScore: row.availabilityScore,
      reviewStatus: row.reviewStatus as ReviewStatus,
      reportsLocked: row.reportsLocked,
      suppressedUntil: row.suppressedUntil,
      suppressedReason: row.suppressedReason,
      availabilityCheckedAt: row.availabilityCheckedAt,
      availabilitySnoozedUntil: row.availabilitySnoozedUntil,
      minPriceVnd: row.minPriceVnd,
      mergedIntoId: row.mergedIntoId,
      fakenessLevel: row.fakenessLevel as FakenessLevel,
      validFakeReports: reports.fake,
      validUnavailableReports: reports.unavailable,
      posterFlags: poster,
      availabilityStale:
        expected !== null && daysBetween(lastPostedAt, new Date()) > expected,
    };
  }

  const staleCondition = sql`${LISTINGS.lastPostedAt} < now() - (${LISTINGS.expectedListedDays} * interval '1 day')`;

  async function getCounts(now: Date = new Date()): Promise<TrustCounts> {
    const [stale] = await db
      .select({ value: count() })
      .from(LISTINGS)
      .where(
        and(
          publicListingCondition(now),
          isNotNull(LISTINGS.expectedListedDays),
          staleCondition,
          or(
            isNull(LISTINGS.availabilitySnoozedUntil),
            lte(LISTINGS.availabilitySnoozedUntil, now),
          ),
        ),
      );
    const [fakeQueue] = await db
      .select({ value: sql<number>`count(distinct ${REPORTS.listingId})::int` })
      .from(REPORTS)
      .where(and(eq(REPORTS.category, "fake"), eq(REPORTS.status, "valid")));
    const [reports] = await db
      .select({ value: count() })
      .from(REPORTS)
      .where(eq(REPORTS.status, "valid"));
    const [suppressed] = await db
      .select({ value: count() })
      .from(LISTINGS)
      .where(
        and(
          isNotNull(LISTINGS.suppressedUntil),
          gt(LISTINGS.suppressedUntil, now),
        ),
      );
    const [duplicates] = await db
      .select({ value: count() })
      .from(CANDIDATES)
      .where(eq(CANDIDATES.status, "pending"));
    const [fakePosters] = await db
      .select({ value: count() })
      .from(POSTERS)
      .where(eq(POSTERS.isFake, true));

    return {
      stale: Number(stale?.value ?? 0),
      fakeQueue: Number(fakeQueue?.value ?? 0),
      reports: Number(reports?.value ?? 0),
      // Active suppressions only; past cooldowns are history.
      suppressed: Number(suppressed?.value ?? 0),
      duplicates: Number(duplicates?.value ?? 0),
      fakePosters: Number(fakePosters?.value ?? 0),
    };
  }

  async function getAvailabilityQueue(
    limit = 50,
    now: Date = new Date(),
  ): Promise<AvailabilityQueueItem[]> {
    void now;

    return db
      .select({
        id: LISTINGS.id,
        slug: LISTINGS.slug,
        titleVi: LISTINGS.titleVi,
        titleEn: LISTINGS.titleEn,
        districtId: LISTINGS.districtId,
        kind: LISTINGS.kind,
        lastPostedAt: LISTINGS.lastPostedAt,
        expectedListedDays: LISTINGS.expectedListedDays,
        daysSincePosted: sql<number>`round((extract(epoch from now() - ${LISTINGS.lastPostedAt}) / 86400.0)::numeric, 1)::double precision`,
        ratio: sql<number>`round((extract(epoch from now() - ${LISTINGS.lastPostedAt}) / 86400.0 / ${LISTINGS.expectedListedDays})::numeric, 2)::double precision`,
        availabilityScore: LISTINGS.availabilityScore,
        fakenessLevel: LISTINGS.fakenessLevel,
        validUnavailableReports: LISTINGS.validUnavailableReports,
      })
      .from(LISTINGS)
      .where(
        and(
          publicListingCondition(now),
          isNotNull(LISTINGS.expectedListedDays),
          staleCondition,
          or(
            isNull(LISTINGS.availabilitySnoozedUntil),
            lte(LISTINGS.availabilitySnoozedUntil, now),
          ),
        ),
      )
      .orderBy(
        desc(
          sql`(extract(epoch from now() - ${LISTINGS.lastPostedAt}) / 86400.0 / ${LISTINGS.expectedListedDays})`,
        ),
      )
      .limit(limit);
  }

  async function getFakeQueue(limit = 50): Promise<FakeQueueItem[]> {
    const fakeCount = sql<number>`(
      select count(*)::int from listing_reports r
      where r.listing_id = listings.id
        and r.category = 'fake'
        and r.status = 'valid'
    )`;

    return db
      .select({
        id: LISTINGS.id,
        slug: LISTINGS.slug,
        titleVi: LISTINGS.titleVi,
        titleEn: LISTINGS.titleEn,
        status: LISTINGS.status,
        reviewStatus: LISTINGS.reviewStatus,
        reportsLocked: LISTINGS.reportsLocked,
        validFakeReports: fakeCount,
        posterCount: sql<number>`(
          select count(distinct lp.poster_id)::int from listing_posts lp
          where lp.listing_id = listings.id
        )`,
        allPostersFake: sql<boolean>`coalesce((
          select bool_and(p.is_fake) from listing_posts lp
          join posters p on p.id = lp.poster_id
          where lp.listing_id = listings.id
        ), false)`,
        lastPostedAt: LISTINGS.lastPostedAt,
      })
      .from(LISTINGS)
      .where(sql`${fakeCount} >= 1`)
      .orderBy(desc(fakeCount), desc(LISTINGS.lastPostedAt))
      .limit(limit);
  }

  async function getDuplicateQueue(limit = 50): Promise<DuplicateQueueItem[]> {
    const a = alias(LISTINGS, "listing_a");
    const b = alias(LISTINGS, "listing_b");

    return db
      .select({
        id: CANDIDATES.id,
        imageSimilarity: CANDIDATES.imageSimilarity,
        streetDistanceM: CANDIDATES.streetDistanceM,
        reasons: CANDIDATES.reasons,
        createdAt: CANDIDATES.createdAt,
        listingAId: a.id,
        listingASlug: a.slug,
        listingATitleVi: a.titleVi,
        listingAPrice: a.minPriceVnd,
        listingBId: b.id,
        listingBSlug: b.slug,
        listingBTitleVi: b.titleVi,
        listingBPrice: b.minPriceVnd,
      })
      .from(CANDIDATES)
      .innerJoin(a, eq(a.id, CANDIDATES.listingAId))
      .innerJoin(b, eq(b.id, CANDIDATES.listingBId))
      .where(eq(CANDIDATES.status, "pending"))
      .orderBy(desc(CANDIDATES.createdAt))
      .limit(limit);
  }

  async function getPosters(limit = 100): Promise<PosterQueueItem[]> {
    return db
      .select({
        id: POSTERS.id,
        source: POSTERS.source,
        displayName: POSTERS.displayName,
        profileUrl: POSTERS.profileUrl,
        isFake: POSTERS.isFake,
        postCount: count(POSTS.id),
        listingCount: sql<number>`count(distinct ${POSTS.listingId})::int`,
      })
      .from(POSTERS)
      .leftJoin(POSTS, eq(POSTS.posterId, POSTERS.id))
      .groupBy(POSTERS.id)
      .orderBy(desc(POSTERS.isFake), desc(count(POSTS.id)))
      .limit(limit);
  }

  async function getReports(limit = 100): Promise<ReportQueueItem[]> {
    return db
      .select({
        id: REPORTS.id,
        listingId: REPORTS.listingId,
        listingSlug: LISTINGS.slug,
        listingTitleVi: LISTINGS.titleVi,
        reporterEmail: REPORTERS.email,
        category: REPORTS.category,
        status: REPORTS.status,
        createdAt: REPORTS.createdAt,
      })
      .from(REPORTS)
      .innerJoin(LISTINGS, eq(LISTINGS.id, REPORTS.listingId))
      .innerJoin(REPORTERS, eq(REPORTERS.id, REPORTS.reporterId))
      .orderBy(desc(REPORTS.createdAt))
      .limit(limit);
  }

  async function getSuppressions(limit = 100): Promise<SuppressionItem[]> {
    return db
      .select({
        id: LISTINGS.id,
        slug: LISTINGS.slug,
        titleVi: LISTINGS.titleVi,
        suppressedUntil: LISTINGS.suppressedUntil,
        suppressedReason: LISTINGS.suppressedReason,
        lastPostedAt: LISTINGS.lastPostedAt,
      })
      .from(LISTINGS)
      .where(isNotNull(LISTINGS.suppressedUntil))
      .orderBy(desc(LISTINGS.suppressedUntil))
      .limit(limit);
  }

  async function getModerationActions(
    limit = 100,
  ): Promise<ModerationActionItem[]> {
    return db
      .select({
        id: ACTIONS.id,
        targetType: ACTIONS.targetType,
        targetId: ACTIONS.targetId,
        action: ACTIONS.action,
        metadata: ACTIONS.metadata,
        createdAt: ACTIONS.createdAt,
      })
      .from(ACTIONS)
      .orderBy(desc(ACTIONS.createdAt))
      .limit(limit);
  }

  return {
    config,
    baseExpectedDays,
    recalculateListing,
    recalculateAll,
    recalculateDistrictMedians,
    getListingTrust,
    getCounts,
    getAvailabilityQueue,
    getFakeQueue,
    getDuplicateQueue,
    getPosters,
    getReports,
    getSuppressions,
    getModerationActions,
    verifyReal,
    confirmFake,
    confirmUnavailable,
    clearReview,
    confirmAvailable,
    setExpectedDays,
    clearSuppression,
    extendSuppression,
    invalidateReport,
    setPosterFake,
    recordDuplicateCandidate,
    chooseSurvivor,
    mergeDuplicate,
    rejectDuplicate,
    logAction,
  };
}

export type TrustRepository = ReturnType<typeof createTrustRepository>;
