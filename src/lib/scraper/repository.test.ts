// @vitest-environment node

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import * as schema from "@/lib/db/schema";
import { createTestDatabase } from "@/lib/db/testing";
import type { Database } from "@/lib/listings/db-repository";

import { publishPost } from "./publish";
import { createScraperRepository } from "./repository";
import type { ExtractResult, FetchedPost } from "./types";

type TestDatabase = Awaited<ReturnType<typeof createTestDatabase>>;

let db: TestDatabase["db"];
let client: TestDatabase["client"];

beforeAll(async () => {
  ({ db, client } = await createTestDatabase());
  await db.insert(schema.districts).values({
    id: "hai-chau",
    name: "Hải Châu",
    lat: 16.0472,
    lng: 108.2199,
  });
});

afterAll(async () => {
  await client.close();
});

function extraction(): ExtractResult {
  return {
    classification: {
      class: "offer",
      listingKind: "rent",
      confidence: 0.9,
      reasons: [],
    },
    language: "vi",
    bilingual: null,
    price: {
      amount: 15_000_000,
      currency: "VND",
      vnd: 15_000_000,
      raw: "15tr",
      confidence: 0.95,
    },
    phone: null,
    areaM2: 50,
    beds: 2,
    baths: null,
    street: "30/4",
    streetCandidates: ["30/4"],
    ward: "Hải Châu 1",
    districtId: "hai-chau",
    lat: 16.04,
    lng: 108.21,
    locationConfidence: "high",
    needsLocationReview: false,
    locationReviewReason: null,
    locationLengthM: 200,
    confidence: 0.9,
    reasons: [],
  };
}

const post: FetchedPost = {
  externalPostId: "post-1",
  url: "https://www.facebook.com/groups/1/posts/1",
  authorName: "Agent",
  authorId: "author-1",
  postedAt: new Date("2026-12-01T00:00:00.000Z"),
  text: "Cho thuê căn hộ 2PN 50m2 đường 30/4, Hải Châu, 15tr/tháng",
  imageUrls: [],
};

describe("scraper repository + publish", () => {
  it("creates a poster only once", async () => {
    const repo = createScraperRepository(db as unknown as Database);
    const first = await repo.getOrCreatePoster({
      source: "facebook",
      externalId: "author-1",
      displayName: "Agent",
      profileUrl: null,
    });
    const second = await repo.getOrCreatePoster({
      source: "facebook",
      externalId: "author-1",
      displayName: "Agent",
      profileUrl: null,
    });

    expect(first).toBe(second);
  });

  it("publishes a draft listing and records the post", async () => {
    const repo = createScraperRepository(db as unknown as Database);
    const posterId = await repo.getOrCreatePoster({
      source: "facebook",
      externalId: "author-1",
      displayName: "Agent",
      profileUrl: null,
    });
    const takenSlugs = await repo.takenSlugs();

    const result = await publishPost({
      source: "facebook",
      sourceGroupId: "1",
      post,
      extraction: extraction(),
      posterId,
      images: [],
      bilingual: {
        vi: "Cho thuê căn hộ",
        en: "Apartment for rent",
        provider: "source",
      },
      duplicate: { decision: "none", listingId: null, score: 0, reasons: [] },
      outsideArea: false,
      repo,
      takenSlugs,
    });

    expect(result.kind).toBe("draft");
    expect(result.listingId).not.toBeNull();

    const [listing] = await db
      .select()
      .from(schema.listings)
      .where(eq(schema.listings.id, result.listingId!));
    expect(listing).toMatchObject({
      status: "draft",
      autoPublished: true,
      importReviewStatus: "pending",
      sourceUrl: post.url,
    });

    const [storedPost] = await db
      .select()
      .from(schema.listingPosts)
      .where(eq(schema.listingPosts.id, result.postId));
    expect(storedPost).toMatchObject({
      listingId: result.listingId,
      externalPostId: "post-1",
      status: "draft",
    });

    const candidates = await repo.recentDedupeCandidates();
    expect(candidates.some((row) => row.listingId === result.listingId)).toBe(
      true,
    );
  });

  it("records scrape runs", async () => {
    const repo = createScraperRepository(db as unknown as Database);
    const id = await repo.createScrapeRun("1", null);

    await repo.finishScrapeRun(id, {
      status: "success",
      postsFetched: 10,
      postsNew: 4,
      offers: 2,
      ignored: 2,
      published: 1,
      drafted: 1,
      errors: 0,
      errorMessage: null,
      cursorBefore: null,
      cursorAfter: "2026-12-01T00:00:00.000Z",
    });

    const [run] = await db
      .select()
      .from(schema.scrapeRuns)
      .where(eq(schema.scrapeRuns.id, id));
    expect(run).toMatchObject({ status: "success", postsFetched: 10 });
  });
});
