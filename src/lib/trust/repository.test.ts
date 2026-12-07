// @vitest-environment node

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import * as schema from "@/lib/db/schema";
import { seedDatabase } from "@/lib/db/seed";
import { createTestDatabase } from "@/lib/db/testing";
import { createDbListingRepository } from "@/lib/listings/db-repository";

import { createTrustRepository, type TrustRepository } from "./repository";

let client: Awaited<ReturnType<typeof createTestDatabase>>["client"];
let db: Awaited<ReturnType<typeof createTestDatabase>>["db"];
let trust: TrustRepository;
let publicRepo: ReturnType<typeof createDbListingRepository>;

const DAY = 24 * 60 * 60 * 1_000;

beforeAll(async () => {
  const testDatabase = await createTestDatabase();

  client = testDatabase.client;
  db = testDatabase.db;
  trust = createTrustRepository(db);
  publicRepo = createDbListingRepository(db);
  await seedDatabase(db, { reset: true });
});

afterAll(async () => {
  await client.close();
});

async function listingByKind(kind: "rent" | "sale") {
  const [row] = await db
    .select()
    .from(schema.listings)
    .where(eq(schema.listings.kind, kind))
    .limit(1);

  if (!row) throw new Error(`No ${kind} listing in the seed.`);
  return row;
}

async function addPoster(name: string, isFake = false) {
  const [row] = await db
    .insert(schema.posters)
    .values({
      source: "facebook",
      externalId: name,
      displayName: name,
      isFake,
    })
    .returning();

  return row!;
}

async function addPost(input: {
  listingId: string;
  posterId: string;
  postedAt: Date;
  priceVnd: number;
  externalPostId: string;
}) {
  const [row] = await db
    .insert(schema.listingPosts)
    .values({
      listingId: input.listingId,
      posterId: input.posterId,
      source: "facebook",
      sourceGroupId: "group",
      externalPostId: input.externalPostId,
      postedAt: input.postedAt,
      rawText: "Cho thuê nhà nguyên căn",
      priceVnd: input.priceVnd,
      status: "linked",
    })
    .returning();

  return row!;
}

async function addReporter(email: string) {
  const [row] = await db
    .insert(schema.reporters)
    .values({ email, verifiedAt: new Date() })
    .returning();

  return row!;
}

describe("trust repository", () => {
  it("stores availability and fakeness, then applies the poster rule", async () => {
    const listing = await listingByKind("rent");
    const now = new Date();
    const firstSeenAt = new Date(now.getTime() - 40 * DAY);
    const lastPostedAt = new Date(now.getTime() - 10 * DAY);

    await db
      .update(schema.listings)
      .set({ firstSeenAt, lastPostedAt, priceVnd: 10_000_000 })
      .where(eq(schema.listings.id, listing.id));

    const posterA = await addPoster("poster-a");
    await addPost({
      listingId: listing.id,
      posterId: posterA.id,
      postedAt: lastPostedAt,
      priceVnd: 10_000_000,
      externalPostId: `${listing.id}-a`,
    });

    const snapshot = await trust.recalculateListing(listing.id, now);

    expect(snapshot).not.toBeNull();
    expect(snapshot!.availabilityScore).toBeGreaterThan(0.6);
    expect(snapshot!.availabilityScore).toBeLessThan(0.8);
    expect(snapshot!.fakenessLevel).toBe("green");

    const posterB = await addPoster("poster-b", true);
    await addPost({
      listingId: listing.id,
      posterId: posterB.id,
      postedAt: lastPostedAt,
      priceVnd: 9_000_000,
      externalPostId: `${listing.id}-b`,
    });

    expect(
      (await trust.recalculateListing(listing.id, now))!.fakenessLevel,
    ).toBe("green");

    await trust.setPosterFake(posterA.id, true);

    const red = await trust.getListingTrust(listing.id);
    expect(red!.fakenessLevel).toBe("red");
  });

  it("locks reporting and forces green after verify real", async () => {
    const listing = await listingByKind("rent");

    for (let index = 0; index < 5; index += 1) {
      const reporter = await addReporter(`trust-${index}@example.com`);
      await db.insert(schema.listingReports).values({
        listingId: listing.id,
        reporterId: reporter.id,
        category: "fake",
      });
    }

    const before = await trust.getListingTrust(listing.id);
    expect(before!.validFakeReports).toBe(5);
    expect(before!.fakenessLevel).toBe("red");

    await trust.verifyReal(listing.id);

    const real = await trust.getListingTrust(listing.id);
    expect(real!.reviewStatus).toBe("verified_real");
    expect(real!.reportsLocked).toBe(true);
    expect(real!.fakenessLevel).toBe("green");

    await trust.clearReview(listing.id);

    const cleared = await trust.getListingTrust(listing.id);
    expect(cleared!.reviewStatus).toBe("unreviewed");
    expect(cleared!.reportsLocked).toBe(false);
    expect(cleared!.fakenessLevel).toBe("red");
    expect(cleared!.availabilityScore).toBeGreaterThan(0);
  });

  it("suppresses and then requires a newer post after the cooldown", async () => {
    const listing = await listingByKind("sale");
    const now = new Date();

    await db
      .update(schema.listings)
      .set({
        status: "published",
        firstSeenAt: new Date(now.getTime() - 5 * DAY),
        lastPostedAt: now,
      })
      .where(eq(schema.listings.id, listing.id));

    expect(await publicRepo.getListingBySlug(listing.slug)).not.toBeNull();

    await trust.confirmUnavailable(listing.id, now);

    expect(await publicRepo.getListingBySlug(listing.slug)).toBeNull();
    const hidden = await publicRepo.getHiddenListingBySlug(listing.slug);
    expect(hidden?.suppressedUntil).not.toBeNull();

    // Cooldown has not elapsed, and reposts older than the cooldown are ignored.
    await db
      .update(schema.listings)
      .set({
        suppressedUntil: new Date(now.getTime() - DAY),
        lastPostedAt: new Date(now.getTime() - 2 * DAY),
      })
      .where(eq(schema.listings.id, listing.id));
    expect(await publicRepo.getListingBySlug(listing.slug)).toBeNull();

    // New post after the cooldown resurfaces it.
    await db
      .update(schema.listings)
      .set({ lastPostedAt: new Date(now.getTime() - DAY / 2) })
      .where(eq(schema.listings.id, listing.id));
    expect(await publicRepo.getListingBySlug(listing.slug)).not.toBeNull();

    await trust.clearSuppression(listing.id);
    expect(await publicRepo.getListingBySlug(listing.slug)).not.toBeNull();
  });

  it("exposes the admin queues and counts", async () => {
    const listing = await listingByKind("sale");
    const now = new Date();

    await db
      .update(schema.listings)
      .set({
        status: "published",
        reviewStatus: "unreviewed",
        mergedIntoId: null,
        suppressedUntil: null,
        availabilitySnoozedUntil: null,
        firstSeenAt: new Date(now.getTime() - 100 * DAY),
        lastPostedAt: new Date(now.getTime() - 40 * DAY),
        expectedListedDays: 20,
        availabilityScore: 0.05,
      })
      .where(eq(schema.listings.id, listing.id));

    const queue = await trust.getAvailabilityQueue(50, now);
    expect(queue.some((item) => item.id === listing.id)).toBe(true);
    expect(queue.every((item) => typeof item.ratio === "number")).toBe(true);
    expect(queue.every((item) => typeof item.daysSincePosted === "number")).toBe(
      true,
    );

    const counts = await trust.getCounts(now);
    expect(counts.stale).toBeGreaterThan(0);
    expect(counts.fakeQueue).toBeGreaterThan(0);
    expect(counts.reports).toBeGreaterThan(0);
    expect(counts.fakePosters).toBeGreaterThan(0);

    const fakeQueue = await trust.getFakeQueue(50);
    expect(fakeQueue.length).toBeGreaterThan(0);

    const reports = await trust.getReports(50);
    expect(reports.length).toBeGreaterThan(0);

    const posters = await trust.getPosters(50);
    expect(posters.length).toBeGreaterThan(0);
    expect(posters.some((poster) => poster.postCount > 0)).toBe(true);

    const saleRows = await db
      .select()
      .from(schema.listings)
      .where(eq(schema.listings.kind, "sale"))
      .limit(2);
    if (saleRows[0] && saleRows[1]) {
      await trust.recordDuplicateCandidate({
        listingAId: saleRows[0].id,
        listingBId: saleRows[1].id,
        imageSimilarity: 0.7,
        reasons: { test: "queue" },
      });
      expect((await trust.getDuplicateQueue(50)).length).toBeGreaterThan(0);
    }
  });

  it("merges a candidate into the lowest-priced survivor", async () => {
    const a = await listingByKind("rent");
    const second = (
      await db
        .select()
        .from(schema.listings)
        .where(eq(schema.listings.kind, "rent"))
        .limit(2)
    )[1];
    if (!second) throw new Error("Need two rent listings.");

    await db
      .update(schema.listings)
      .set({ minPriceVnd: 5_000_000 })
      .where(eq(schema.listings.id, a.id));
    await db
      .update(schema.listings)
      .set({ minPriceVnd: 9_000_000 })
      .where(eq(schema.listings.id, second.id));

    const candidateId = await trust.recordDuplicateCandidate({
      listingAId: second.id,
      listingBId: a.id,
      imageSimilarity: 0.8,
      reasons: { test: true },
    });

    const result = await trust.mergeDuplicate(candidateId!);

    expect(result).toEqual({ survivorId: a.id, mergedId: second.id });

    const [merged] = await db
      .select()
      .from(schema.listings)
      .where(eq(schema.listings.id, second.id));
    expect(merged?.mergedIntoId).toBe(a.id);
    expect(merged?.status).toBe("archived");
    expect(await publicRepo.getListingBySlug(second.slug)).toBeNull();

    const hidden = await publicRepo.getHiddenListingBySlug(second.slug);
    expect(hidden?.mergedIntoSlug).toBe(a.slug);
  });
});
