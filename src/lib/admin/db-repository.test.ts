// @vitest-environment node

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createDbListingRepository } from "@/lib/listings/db-repository";
import { seedDatabase, refreshListingSummary } from "@/lib/db/seed";
import { createTestDatabase } from "@/lib/db/testing";
import type { ListingInput } from "@/lib/admin/validation";

import { createAdminRepository, type AdminRepository } from "./db-repository";

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_MEDIA_BASE_URL = "https://cdn.test";
});

let client: Awaited<ReturnType<typeof createTestDatabase>>["client"];
let db: Awaited<ReturnType<typeof createTestDatabase>>["db"];
let admin: AdminRepository;
let publicRepo: ReturnType<typeof createDbListingRepository>;

beforeAll(async () => {
  const testDatabase = await createTestDatabase();

  client = testDatabase.client;
  db = testDatabase.db;
  admin = createAdminRepository(db);
  publicRepo = createDbListingRepository(db);
  await seedDatabase(db, { reset: true });
});

afterAll(async () => {
  await client.close();
});

function singleInput(overrides: Partial<ListingInput> = {}): ListingInput {
  return {
    version: 1,
    slug: "",
    kind: "sale",
    listingType: "single",
    propertyType: "house",
    districtId: "hai-chau",
    titleVi: "Nhà kiểm thử quản trị",
    titleEn: "Admin test home",
    descriptionVi: "Mô tả kiểm thử",
    descriptionEn: "Test description",
    streetVi: "Đường kiểm thử",
    streetEn: "Test street",
    wardVi: "Phường kiểm thử",
    wardEn: "Test ward",
    lat: 16.05,
    lng: 108.22,
    listedAt: "2026-12-01",
    featured: false,
    priceVnd: 5_000_000_000,
    areaM2: 100,
    beds: 3,
    baths: 2,
    unitsAvailable: null,
    websiteUrl: "",
    amenities: ["pool"],
    views: ["sea"],
    ...overrides,
  };
}

function buildingInput(overrides: Partial<ListingInput> = {}): ListingInput {
  return singleInput({
    listingType: "building",
    propertyType: "apartment",
    priceVnd: null,
    areaM2: null,
    beds: null,
    baths: null,
    unitsAvailable: 0,
    websiteUrl: "https://example.com",
    ...overrides,
  });
}

describe("admin listing lifecycle", () => {
  it("creates a draft invisible publicly, publishes, then archives", async () => {
    const created = await admin.create(singleInput(), "admin-lifecycle-home");

    expect(created.status).toBe("draft");
    expect(created.version).toBe(1);

    await refreshListingSummary(db);
    expect(
      await publicRepo.getListingBySlug("admin-lifecycle-home"),
    ).toBeNull();

    const published = await admin.updateStatus(
      created.id,
      created.version,
      "published",
    );

    expect(published.status).toBe("ok");

    if (published.status !== "ok") {
      throw new Error("expected publish to succeed");
    }

    expect(published.listing.status).toBe("published");
    expect(published.listing.publishedAt).not.toBeNull();

    await refreshListingSummary(db);
    expect(
      await publicRepo.getListingBySlug("admin-lifecycle-home"),
    ).not.toBeNull();

    const archived = await admin.updateStatus(
      created.id,
      published.listing.version,
      "archived",
    );

    expect(archived.status).toBe("ok");
    await refreshListingSummary(db);
    expect(
      await publicRepo.getListingBySlug("admin-lifecycle-home"),
    ).toBeNull();

    const audit = await admin.auditForListing(created.id);
    const actions = audit.map((entry) => entry.action).reverse();

    expect(actions).toEqual(
      expect.arrayContaining(["create", "publish", "archive"]),
    );
    expect(audit.every((entry) => entry.listingId === created.id)).toBe(true);
  });

  it("returns a conflict instead of overwriting a newer edit", async () => {
    const created = await admin.create(
      singleInput({ titleVi: "Bản gốc", titleEn: "Original" }),
      "admin-conflict-home",
    );
    const first = await admin.update(
      created.id,
      created.version,
      singleInput({ titleVi: "Lần một", titleEn: "First" }),
      "admin-conflict-home",
    );

    expect(first.status).toBe("ok");

    const stale = await admin.update(
      created.id,
      created.version,
      singleInput({ titleVi: "Lần hai", titleEn: "Second" }),
      "admin-conflict-home",
    );

    expect(stale.status).toBe("conflict");

    const current = await admin.getById(created.id);

    expect(current?.titleVi).toBe("Lần một");
    expect(current?.version).toBe(2);
  });
});

describe("admin floor plans and duplication", () => {
  it("replaces floor plans and keeps the unit total in sync", async () => {
    const created = await admin.create(
      buildingInput({ titleVi: "Tòa nhà kiểm thử", titleEn: "Test tower" }),
      "admin-building-home",
    );
    const result = await admin.replaceFloorPlans(created.id, created.version, [
      {
        nameVi: "Căn 2PN",
        nameEn: "2BR",
        beds: 2,
        baths: 2,
        areaM2: 70,
        priceVnd: 3_000_000_000,
        available: 3,
      },
      {
        nameVi: "Căn 3PN",
        nameEn: "3BR",
        beds: 3,
        baths: 2,
        areaM2: 95,
        priceVnd: 4_500_000_000,
        available: 2,
      },
    ]);

    expect(result.status).toBe("ok");

    if (result.status !== "ok") {
      throw new Error("expected floor plan save to succeed");
    }

    expect(result.listing.unitsAvailable).toBe(5);
    expect(result.listing.floorPlans).toHaveLength(2);
    expect(result.listing.floorPlans[0]?.nameVi).toBe("Căn 2PN");
  });

  it("duplicates a listing with its plans and photos as a draft", async () => {
    const created = await admin.create(
      buildingInput({ titleVi: "Bản gốc", titleEn: "Source" }),
      "admin-duplicate-source",
    );
    await admin.replaceFloorPlans(created.id, created.version, [
      {
        nameVi: "Căn",
        nameEn: "Unit",
        beds: 2,
        baths: 1,
        areaM2: 60,
        priceVnd: 1_000,
        available: 4,
      },
    ]);
    const withPlan = await admin.getById(created.id);

    if (!withPlan) {
      throw new Error("missing source listing");
    }

    await admin.insertImage(created.id, {
      storageKey: "listings/source/hash-1200.avif",
      originalKey: "originals/source/hash.jpg",
      width: 1200,
      height: 800,
      blurDataUrl: "data:image/webp;base64,AAAA",
    });

    const copy = await admin.duplicate(created.id, "admin-duplicate-copy");

    expect(copy).not.toBeNull();
    expect(copy?.status).toBe("draft");
    expect(copy?.slug).toBe("admin-duplicate-copy");
    expect(copy?.floorPlans).toHaveLength(1);
    expect(copy?.images).toHaveLength(1);
    expect(copy?.images[0]?.isCover).toBe(true);

    const audit = await admin.auditForListing(copy!.id);
    expect(audit.some((entry) => entry.action === "duplicate")).toBe(true);
  });
});

describe("admin photo metadata", () => {
  it("updates alt text, cover, order and deletes a photo", async () => {
    const created = await admin.create(
      singleInput({ titleVi: "Ảnh kiểm thử", titleEn: "Photo test" }),
      "admin-photo-home",
    );
    const first = await admin.insertImage(created.id, {
      storageKey: "listings/admin-photo-home/a-1200.avif",
      originalKey: "originals/admin-photo-home/a.jpg",
      width: 1200,
      height: 800,
      blurDataUrl: "data:image/webp;base64,AAAA",
    });
    const second = await admin.insertImage(created.id, {
      storageKey: "listings/admin-photo-home/b-1200.avif",
      originalKey: "originals/admin-photo-home/b.jpg",
      width: 1200,
      height: 800,
      blurDataUrl: "data:image/webp;base64,BBBB",
    });

    expect(first.isCover).toBe(true);
    expect(second.isCover).toBe(false);
    expect(second.sortOrder).toBe(1);

    const updated = await admin.updateImageAlt(second.id, "Mô tả", "Alt text");
    expect(updated?.altVi).toBe("Mô tả");

    const cover = await admin.setCoverImage(second.id);
    expect(cover?.isCover).toBe(true);

    const published = await admin.updateStatus(
      created.id,
      created.version,
      "published",
    );
    expect(published.status).toBe("ok");
    await refreshListingSummary(db);

    const publicListing = await publicRepo.getListingBySlug("admin-photo-home");
    expect(publicListing?.images[0]?.alt.en).toBe("Alt text");

    expect(await admin.moveImage(second.id, "up")).toBe(true);

    const afterMove = await admin.getById(created.id);
    expect(afterMove?.images.map((image) => image.id)).toEqual([
      second.id,
      first.id,
    ]);
    expect(afterMove?.images[0]?.isCover).toBe(true);

    const deleted = await admin.deleteImage(first.id);
    expect(deleted?.id).toBe(first.id);

    const afterDelete = await admin.getById(created.id);
    expect(afterDelete?.images).toHaveLength(1);
  });
});

describe("media jobs", () => {
  it("claims a job once and allows a retry after failure", async () => {
    const created = await admin.create(
      singleInput({ titleVi: "Job kiểm thử", titleEn: "Job test" }),
      "admin-media-job-home",
    );
    const job = await admin.createMediaJob(
      created.id,
      "originals/admin-media-job-home/one.jpg",
    );

    expect(job.status).toBe("queued");
    expect(await admin.claimMediaJob(job.id)).toBe(true);
    expect(await admin.claimMediaJob(job.id)).toBe(false);

    await admin.markMediaJob(job.id, "failed", "processing_failed");

    expect(await admin.claimMediaJob(job.id)).toBe(true);

    const unfinished = await admin.unfinishedMediaJobs(created.id);
    expect(unfinished.some((entry) => entry.id === job.id)).toBe(true);
  });
});

describe("admin listing queries", () => {
  it("filters by status, kind and normalized text", async () => {
    await admin.create(
      singleInput({
        titleVi: "Căn hộ đặc biệt ven sông",
        titleEn: "Special riverside flat",
      }),
      "admin-search-home",
    );
    await refreshListingSummary(db);

    const byText = await admin.list({ q: "can ho dac biet" });

    expect(byText.items.some((item) => item.slug === "admin-search-home")).toBe(
      true,
    );

    const drafts = await admin.list({
      status: "draft",
      q: "admin-search-home",
    });
    expect(drafts.items).toHaveLength(1);

    const published = await admin.list({
      status: "published",
      q: "admin-search-home",
    });
    expect(published.items).toHaveLength(0);

    const counts = await admin.counts();

    expect(counts.total).toBeGreaterThanOrEqual(1);
    expect(counts.draft).toBeGreaterThanOrEqual(1);
    expect(counts.published).toBeGreaterThanOrEqual(40);
  });
});
