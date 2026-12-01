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
    street: "Đường kiểm thử",
    ward: "Thạch Thang",
    lat: 16.05,
    lng: 108.22,
    listedAt: "2026-12-01",
    featured: false,
    priceVnd: 5_000_000_000,
    areaM2: 100,
    beds: 3,
    baths: 2,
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

  it("logs only the status transition when the editor resubmits no edits", async () => {
    const input = singleInput({
      titleVi: "Tin chỉ đổi trạng thái",
      titleEn: "Status-only listing",
      listedAt: "2026-11-15",
    });
    const created = await admin.create(input, "admin-status-only-home");
    const image = await admin.insertImage(created.id, {
      storageKey: "listings/admin-status-only-home/a-1200.avif",
      originalKey: "originals/admin-status-only-home/a.jpg",
      width: 1200,
      height: 800,
      blurDataUrl: "data:image/webp;base64,AAAA",
    });
    const unchangedImages = [
      {
        id: image.id,
        altVi: image.altVi,
        altEn: image.altEn,
        isCover: image.isCover,
        deleted: false,
      },
    ];

    const publishedSave = await admin.update(
      created.id,
      created.version,
      input,
      "admin-status-only-home",
    );
    expect(publishedSave.status).toBe("ok");

    if (publishedSave.status !== "ok") {
      throw new Error("expected the no-op save to succeed");
    }

    await admin.applyImageChanges(created.id, unchangedImages);

    const published = await admin.updateStatus(
      created.id,
      publishedSave.listing.version,
      "published",
    );
    expect(published.status).toBe("ok");

    if (published.status !== "ok") {
      throw new Error("expected publish to succeed");
    }

    const archivedSave = await admin.update(
      created.id,
      published.listing.version,
      input,
      "admin-status-only-home",
    );
    expect(archivedSave.status).toBe("ok");

    if (archivedSave.status !== "ok") {
      throw new Error("expected the no-op save to succeed");
    }

    await admin.applyImageChanges(created.id, unchangedImages);

    const archived = await admin.updateStatus(
      created.id,
      archivedSave.listing.version,
      "archived",
    );
    expect(archived.status).toBe("ok");

    const actions = (await admin.auditForListing(created.id))
      .map((entry) => entry.action)
      .reverse();

    expect(actions).toEqual(["create", "image_add", "publish", "archive"]);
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

  it("hard-deletes a draft with its images and keeps an audit snapshot", async () => {
    const created = await admin.create(
      buildingInput({ titleVi: "Tin cần xóa", titleEn: "Delete me" }),
      "admin-delete-home",
    );

    await admin.replaceUnits(created.id, created.version, [
      {
        name: "A-1203",
        floor: 12,
        descriptionVi: "",
        descriptionEn: "",
        beds: 2,
        baths: 2,
        areaM2: 70,
        priceVnd: 3_000_000_000,
        status: "available",
        ownerType: "developer",
        views: [],
        features: [],
      },
    ]);
    await admin.insertImage(created.id, {
      storageKey: "listings/admin-delete-home/a-1200.avif",
      originalKey: "originals/admin-delete-home/a.jpg",
      width: 1200,
      height: 800,
      blurDataUrl: "data:image/webp;base64,AAAA",
    });

    const removed = await admin.remove(created.id);

    expect(removed?.id).toBe(created.id);
    expect(removed?.images).toHaveLength(1);
    expect(removed?.units).toHaveLength(1);
    expect(await admin.getById(created.id)).toBeNull();
    expect(await admin.countImages(created.id)).toBe(0);

    const entry = (await admin.recentAudit(50)).find(
      (candidate) =>
        candidate.action === "delete" &&
        (candidate.changes.deletedListing as { slug?: string } | undefined)
          ?.slug === "admin-delete-home",
    );

    expect(entry?.listingId).toBeNull();
    expect(entry?.changes.deletedListing).toMatchObject({
      slug: "admin-delete-home",
      titleVi: "Tin cần xóa",
    });
  });

  it("returns null when deleting a listing that does not exist", async () => {
    expect(
      await admin.remove("00000000-0000-0000-0000-000000000000"),
    ).toBeNull();
  });
});

describe("admin units and duplication", () => {
  it("replaces units and keeps availability derived from status", async () => {
    const created = await admin.create(
      buildingInput({ titleVi: "Tòa nhà kiểm thử", titleEn: "Test tower" }),
      "admin-building-home",
    );
    const result = await admin.replaceUnits(created.id, created.version, [
      {
        name: "A-1203",
        floor: 12,
        descriptionVi: "",
        descriptionEn: "",
        beds: 2,
        baths: 2,
        areaM2: 70,
        priceVnd: 3_000_000_000,
        status: "available",
        ownerType: "developer",
        views: [],
        features: [],
      },
      {
        name: "A-1204",
        floor: 12,
        descriptionVi: "",
        descriptionEn: "",
        beds: 3,
        baths: 2,
        areaM2: 95,
        priceVnd: 4_500_000_000,
        status: "reserved",
        ownerType: "individual",
        views: [],
        features: [],
      },
    ]);

    expect(result.status).toBe("ok");

    if (result.status !== "ok") {
      throw new Error("expected unit save to succeed");
    }

    expect(result.listing.units).toHaveLength(2);
    expect(result.listing.units[0]?.name).toBe("A-1203");
    expect(result.listing.units[1]?.status).toBe("reserved");
  });

  it("keeps unit ids and unit photos across an edit", async () => {
    const created = await admin.create(
      buildingInput({ titleVi: "Tòa nhà ảnh", titleEn: "Photo tower" }),
      "admin-unit-photos",
    );
    const first = await admin.replaceUnits(created.id, created.version, [
      {
        name: "C-0801",
        floor: 8,
        descriptionVi: "",
        descriptionEn: "",
        beds: 1,
        baths: 1,
        areaM2: 45,
        priceVnd: 2_000_000_000,
        status: "available",
        ownerType: "individual",
        views: [],
        features: [],
      },
    ]);

    if (first.status !== "ok") {
      throw new Error("expected unit save to succeed");
    }

    const unitId = first.listing.units[0]?.id;

    if (!unitId) {
      throw new Error("expected a saved unit id");
    }

    const image = await admin.insertImage(
      created.id,
      {
        storageKey: "listings/admin-unit-photos/c-0801.avif",
        originalKey: "originals/admin-unit-photos/c-0801.jpg",
        width: 1200,
        height: 800,
        blurDataUrl: "data:image/webp;base64,AAAA",
      },
      { pending: false, unitId },
    );

    expect(image.unitId).toBe(unitId);

    const reloaded = await admin.getById(created.id);

    expect(reloaded?.images).toHaveLength(0);
    expect(reloaded?.units[0]?.images).toHaveLength(1);

    const edited = await admin.replaceUnits(created.id, first.listing.version, [
      {
        id: unitId,
        name: "C-0801",
        floor: 8,
        descriptionVi: "",
        descriptionEn: "",
        beds: 1,
        baths: 1,
        areaM2: 45,
        priceVnd: 2_100_000_000,
        status: "reserved",
        ownerType: "individual",
        views: [],
        features: [],
      },
    ]);

    if (edited.status !== "ok") {
      throw new Error("expected unit edit to succeed");
    }

    expect(edited.listing.units[0]?.id).toBe(unitId);
    expect(edited.listing.units[0]?.images).toHaveLength(1);
    expect(edited.listing.units[0]?.priceVnd).toBe(2_100_000_000);
  });

  it("duplicates a listing with its units and photos as a draft", async () => {
    const created = await admin.create(
      buildingInput({ titleVi: "Bản gốc", titleEn: "Source" }),
      "admin-duplicate-source",
    );
    await admin.replaceUnits(created.id, created.version, [
      {
        name: "B-0701",
        floor: 7,
        descriptionVi: "",
        descriptionEn: "",
        beds: 2,
        baths: 1,
        areaM2: 60,
        priceVnd: 1_000,
        status: "available",
        ownerType: "developer",
        views: [],
        features: [],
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
    expect(copy?.units).toHaveLength(1);
    expect(copy?.units[0]?.name).toBe("B-0701");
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

describe("pending photo commits", () => {
  it("keeps uploaded photos out of public reads until Save commits them", async () => {
    const created = await admin.create(
      singleInput({ titleVi: "Ảnh chờ lưu", titleEn: "Pending photo" }),
      "admin-pending-photo-home",
    );
    const active = await admin.insertImage(created.id, {
      storageKey: "listings/admin-pending-photo-home/a-1200.avif",
      originalKey: "originals/admin-pending-photo-home/a.jpg",
      width: 1200,
      height: 800,
      blurDataUrl: "data:image/webp;base64,AAAA",
    });
    const pending = await admin.insertImage(
      created.id,
      {
        storageKey: "listings/admin-pending-photo-home/b-1200.avif",
        originalKey: "originals/admin-pending-photo-home/b.jpg",
        width: 1200,
        height: 800,
        blurDataUrl: "data:image/webp;base64,BBBB",
      },
      { pending: true },
    );

    expect(pending.pending).toBe(true);

    const published = await admin.updateStatus(
      created.id,
      created.version,
      "published",
    );
    expect(published.status).toBe("ok");
    await refreshListingSummary(db);

    const beforeSave = await publicRepo.getListingBySlug(
      "admin-pending-photo-home",
    );
    expect(beforeSave?.images).toHaveLength(1);

    const result = await admin.applyImageChanges(created.id, [
      {
        id: pending.id,
        altVi: "Ảnh mới",
        altEn: "New photo",
        isCover: true,
        deleted: false,
      },
      {
        id: active.id,
        altVi: "Ảnh cũ",
        altEn: "Old photo",
        isCover: false,
        deleted: false,
      },
    ]);

    expect(result.deleted).toHaveLength(0);

    const afterSave = await publicRepo.getListingBySlug(
      "admin-pending-photo-home",
    );
    expect(afterSave?.images).toHaveLength(2);
    expect(afterSave?.images[0]?.alt.en).toBe("New photo");
    expect(afterSave?.images[1]?.alt.en).toBe("Old photo");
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
