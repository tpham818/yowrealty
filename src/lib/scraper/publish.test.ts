import { describe, expect, it, vi } from "vitest";

import { publishPost } from "./publish";
import type { ScraperRepository } from "./repository";
import type { ExtractResult, FetchedPost } from "./types";

const post: FetchedPost = {
  externalPostId: "123",
  url: "https://www.facebook.com/groups/1/posts/123",
  authorName: "Agent",
  authorId: "author-1",
  postedAt: new Date("2026-12-01T00:00:00.000Z"),
  text: "Cho thuê căn hộ 2PN 50m2 đường 30/4, Hải Châu, 15tr/tháng",
  imageUrls: [],
};

function extraction(overrides: Partial<ExtractResult> = {}): ExtractResult {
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
    ...overrides,
  };
}

function fakeRepo() {
  const insertPost = vi.fn(async () => "post-1");
  const updateListingFreshness = vi.fn(async () => {});
  const updateListingPriceFloor = vi.fn(async () => {});
  const insertListing = vi.fn(async () => "listing-1");
  const publishListing = vi.fn(async () => {});
  const insertImage = vi.fn(async () => {});
  const syncLowestPriceDetails = vi.fn(async () => {});
  const refreshTrust = vi.fn(async () => {});
  const recordDuplicateCandidate = vi.fn(async () => null);

  const repo = {
    insertPost,
    updateListingFreshness,
    updateListingPriceFloor,
    insertListing,
    publishListing,
    insertImage,
    syncLowestPriceDetails,
    refreshTrust,
    recordDuplicateCandidate,
  } as unknown as ScraperRepository;

  return {
    repo,
    insertPost,
    updateListingFreshness,
    updateListingPriceFloor,
    insertListing,
    publishListing,
    insertImage,
    syncLowestPriceDetails,
    refreshTrust,
    recordDuplicateCandidate,
  };
}

describe("publishPost", () => {
  it("creates a draft when the listing has no images", async () => {
    const fake = fakeRepo();
    const result = await publishPost({
      source: "facebook",
      sourceGroupId: "1",
      post,
      extraction: extraction(),
      posterId: "poster-1",
      images: [],
      bilingual: {
        vi: "Cho thuê căn hộ",
        en: "Apartment for rent",
        provider: "source",
      },
      duplicate: { decision: "none", listingId: null, score: 0, reasons: [] },
      outsideArea: false,
      repo: fake.repo,
      takenSlugs: new Set<string>(),
    });

    expect(result).toMatchObject({ kind: "draft", listingId: "listing-1" });
    expect(fake.insertListing).toHaveBeenCalledWith(
      expect.objectContaining({ status: "draft", autoPublished: true }),
    );
    expect(fake.publishListing).not.toHaveBeenCalled();
  });

  it("links a duplicate and updates freshness", async () => {
    const fake = fakeRepo();
    const result = await publishPost({
      source: "facebook",
      sourceGroupId: "1",
      post,
      extraction: extraction(),
      posterId: "poster-1",
      images: [],
      bilingual: {
        vi: "Cho thuê căn hộ",
        en: "Apartment for rent",
        provider: "source",
      },
      duplicate: {
        decision: "link",
        listingId: "listing-9",
        score: 1,
        reasons: ["images:2", "location"],
      },
      outsideArea: false,
      repo: fake.repo,
      takenSlugs: new Set<string>(),
    });

    expect(result).toMatchObject({ kind: "linked", listingId: "listing-9" });
    expect(fake.updateListingFreshness).toHaveBeenCalledWith(
      "listing-9",
      post.postedAt,
    );
    expect(fake.insertListing).not.toHaveBeenCalled();
  });

  it("stores an unlinked post when price/area are missing", async () => {
    const fake = fakeRepo();
    const result = await publishPost({
      source: "facebook",
      sourceGroupId: "1",
      post,
      extraction: extraction({ price: null, areaM2: null }),
      posterId: "poster-1",
      images: [],
      bilingual: {
        vi: "Cho thuê căn hộ",
        en: "Apartment for rent",
        provider: "source",
      },
      duplicate: { decision: "none", listingId: null, score: 0, reasons: [] },
      outsideArea: false,
      repo: fake.repo,
      takenSlugs: new Set<string>(),
    });

    expect(result.kind).toBe("post-only");
    expect(fake.insertListing).not.toHaveBeenCalled();
    expect(fake.insertPost).toHaveBeenCalled();
  });
});
