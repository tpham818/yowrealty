import { DA_NANG_BOUNDS, slugify, uniqueSlug } from "@/lib/admin/validation";
import { buildListingSearchText } from "@/lib/listings/search-text";
import type { DistrictId, ListingKind, PropertyType } from "@/types/listing";

import {
  buildListingTitles,
  inferAmenities,
  inferPropertyType,
  inferViews,
} from "./attributes";
import type { DedupeResult } from "./dedupe";
import { processImagesForListing, type IngestedImage } from "./images";
import { normalizeStreetName } from "./normalize";
import type { ScraperRepository } from "./repository";
import type { BilingualPost } from "./translate";
import type { ExtractResult, FetchedPost } from "./types";

export interface PublishInput {
  source: string;
  sourceGroupId: string;
  post: FetchedPost;
  extraction: ExtractResult;
  posterId: string;
  images: readonly IngestedImage[];
  bilingual: BilingualPost;
  duplicate: DedupeResult;
  outsideArea: boolean;
  repo: ScraperRepository;
  takenSlugs: Set<string>;
}

export type PublishKind = "published" | "draft" | "linked" | "post-only";

export interface PublishResult {
  kind: PublishKind;
  listingId: string | null;
  postId: string;
  reason: string;
}

function inDaNang(lat: number, lng: number): boolean {
  return (
    lat >= DA_NANG_BOUNDS.minLat &&
    lat <= DA_NANG_BOUNDS.maxLat &&
    lng >= DA_NANG_BOUNDS.minLng &&
    lng <= DA_NANG_BOUNDS.maxLng
  );
}

function canCreateListing(extraction: ExtractResult): boolean {
  return (
    extraction.districtId !== null &&
    extraction.lat !== null &&
    extraction.lng !== null &&
    inDaNang(extraction.lat, extraction.lng) &&
    extraction.price !== null &&
    extraction.price.vnd > 0 &&
    extraction.areaM2 !== null &&
    extraction.areaM2 > 0 &&
    extraction.classification.listingKind !== null
  );
}

function isPublishable(input: PublishInput, imageCount: number): boolean {
  const { extraction, bilingual } = input;

  return (
    !input.outsideArea &&
    extraction.classification.class === "offer" &&
    extraction.districtId !== null &&
    extraction.lat !== null &&
    extraction.lng !== null &&
    inDaNang(extraction.lat, extraction.lng) &&
    extraction.price !== null &&
    extraction.price.vnd > 0 &&
    extraction.areaM2 !== null &&
    extraction.areaM2 > 0 &&
    extraction.street !== null &&
    extraction.street.trim().length > 0 &&
    extraction.ward !== null &&
    extraction.ward.trim().length > 0 &&
    extraction.locationConfidence !== "unknown" &&
    (extraction.locationReviewReason === null ||
      extraction.locationReviewReason === "long") &&
    extraction.streetCandidates.length <= 1 &&
    imageCount > 0 &&
    bilingual.vi.trim().length > 0 &&
    bilingual.en.trim().length > 0 &&
    bilingual.provider !== "none"
  );
}

function postValues(input: PublishInput, listingId: string | null) {
  const { post, extraction, duplicate } = input;

  return {
    listingId,
    posterId: input.posterId,
    source: input.source,
    sourceGroupId: input.sourceGroupId,
    externalPostId: post.externalPostId,
    sourceUrl: post.url,
    postedAt: post.postedAt,
    rawText: post.text,
    rawPayload: {
      url: post.url,
      authorName: post.authorName,
      authorId: post.authorId,
      imageUrls: post.imageUrls,
      postedAt: post.postedAt.toISOString(),
    },
    extracted: {
      ...extraction,
      outsideArea: input.outsideArea,
      translated: input.bilingual,
    },
    language: extraction.language,
    kind: extraction.classification.listingKind,
    priceVnd: extraction.price?.vnd ?? null,
    areaM2: extraction.areaM2,
    beds: extraction.beds,
    baths: extraction.baths,
    districtId: extraction.districtId,
    ward: extraction.ward,
    street: extraction.street,
    normalizedStreet: extraction.street
      ? normalizeStreetName(extraction.street)
      : null,
    lat: extraction.lat,
    lng: extraction.lng,
    locationConfidence: extraction.locationConfidence,
    imageHashes: input.images.map((image) => image.hash),
    imageKeys: input.images.map((image) => image.key),
    status: listingId ? "linked" : "draft",
    duplicateOfListingId: duplicate.listingId,
    duplicateScore: duplicate.score,
    duplicateReasons: { reasons: duplicate.reasons },
    extractionConfidence: extraction.confidence,
  };
}

export async function publishPost(input: PublishInput): Promise<PublishResult> {
  const { extraction, duplicate, repo } = input;

  // A strong image + location match is auto-linked. Weaker combinations fall
  // through and create a second listing plus an admin duplicate candidate.
  if (duplicate.listingId && duplicate.decision === "link") {
    const postId = await repo.insertPost(
      postValues(input, duplicate.listingId),
    );

    // A repost at a lower price should not leave the public listing stale-high.
    // Details/photos still come from the original post until an admin edits it.
    if (extraction.price && extraction.price.vnd > 0) {
      await repo.updateListingPriceFloor(
        duplicate.listingId,
        extraction.price.vnd,
      );
    }

    await repo.updateListingFreshness(duplicate.listingId, input.post.postedAt);
    await repo.syncLowestPriceDetails(duplicate.listingId);
    await repo.refreshTrust(duplicate.listingId);

    return {
      kind: "linked",
      listingId: duplicate.listingId,
      postId,
      reason: duplicate.decision,
    };
  }

  if (!canCreateListing(extraction)) {
    const postId = await repo.insertPost(postValues(input, null));
    return {
      kind: "post-only",
      listingId: null,
      postId,
      reason: input.outsideArea ? "outside-da-nang" : "missing-listing-fields",
    };
  }

  const kind: ListingKind = extraction.classification.listingKind ?? "rent";
  const districtId = extraction.districtId as DistrictId;
  const propertyType: PropertyType = inferPropertyType(input.post.text);
  const titles = buildListingTitles({
    kind,
    propertyType,
    beds: extraction.beds,
    street: extraction.street,
    ward: extraction.ward,
    districtId,
  });
  const amenities = inferAmenities(input.post.text);
  const views = inferViews(input.post.text);
  const imageRows =
    input.images.length > 0
      ? await processImagesForListing(input.images, titles)
      : [];
  const publishable = isPublishable(input, imageRows.length);

  const slug = uniqueSlug(slugify(titles.vi), input.takenSlugs);
  input.takenSlugs.add(slug);

  const descriptionVi = input.bilingual.vi || input.post.text;
  const descriptionEn = input.bilingual.en || "";
  const street = extraction.street ?? "";
  const ward = extraction.ward ?? "";
  const lat = extraction.lat!;
  const lng = extraction.lng!;

  const listingId = await repo.insertListing({
    slug,
    kind,
    listingType: "single",
    propertyType,
    districtId,
    titleVi: titles.vi,
    titleEn: titles.en,
    descriptionVi,
    descriptionEn,
    street,
    ward,
    lat,
    lng,
    listedAt: input.post.postedAt,
    status: "draft",
    publishedAt: null,
    priceVnd: extraction.price?.vnd ?? null,
    areaM2: extraction.areaM2,
    beds: extraction.beds,
    baths: extraction.baths,
    amenities,
    views,
    searchText: buildListingSearchText({
      kind,
      propertyType,
      title: { vi: titles.vi, en: titles.en },
      description: { vi: descriptionVi, en: descriptionEn },
      address: { street, ward, district: districtId },
      amenities,
      views,
    }),
    sourceUrl: input.post.url,
    firstSeenAt: input.post.postedAt,
    lastPostedAt: input.post.postedAt,
    importReviewStatus: "pending",
    needsLocationReview: extraction.needsLocationReview || !publishable,
    locationConfidence: extraction.locationConfidence,
    outsideArea: false,
    extractionConfidence: extraction.confidence,
    autoPublished: true,
    translationProvider: input.bilingual.provider,
  });

  for (const image of imageRows) {
    await repo.insertImage(listingId, image);
  }

  if (publishable) {
    await repo.publishListing(listingId);
  }

  const postId = await repo.insertPost({
    ...postValues(input, listingId),
    status: publishable ? "published" : "draft",
  });

  if (duplicate.decision === "review" && duplicate.listingId) {
    await repo.recordDuplicateCandidate({
      listingAId: duplicate.listingId,
      listingBId: listingId,
      imageSimilarity: duplicate.reasons.some((reason) =>
        reason.startsWith("images:"),
      )
        ? duplicate.score
        : null,
      reasons: {
        score: duplicate.score,
        reasons: duplicate.reasons,
        sourcePostId: input.post.externalPostId,
      },
    });
  }

  await repo.refreshTrust(listingId);

  return {
    kind: publishable ? "published" : "draft",
    listingId,
    postId,
    reason: publishable ? "complete" : "incomplete",
  };
}
