import {
  and,
  asc,
  desc,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";

import type { Database } from "@/lib/listings/db-repository";
import { buildListingSearchText } from "@/lib/listings/search-text";
import { normalizeSearchText } from "@/lib/filters/text";
import type {
  Amenity,
  DistrictId,
  PropertyType,
  ViewId,
} from "@/types/listing";

import * as schema from "@/lib/db/schema";
import type {
  AdminAuditEntry,
  AdminCounts,
  AdminImage,
  AdminListing,
  AdminListingFilters,
  AdminListingListItem,
  AdminListingPage,
  AdminListingStatus,
  AdminListingType,
  AdminMediaJob,
  AdminMediaJobStatus,
  AdminUnit,
  AdminVideo,
} from "./types";
import {
  diffAdminListing,
  type ListingImageInput,
  type ListingInput,
  type UnitInput,
} from "./validation";

/**
 * Postgres implementation of the staff dashboard repository (YOW-0015).
 *
 * Public reads live in `lib/listings/db-repository.ts` and always filter
 * `status = 'published'`. This module is the only writer: it reads drafts,
 * archives and unpublished rows for the admin UI and records an audit entry for
 * every mutation through the action layer.
 *
 * The Neon HTTP driver has no interactive transactions, so multi-statement
 * operations are ordered to validate first and mutate second. Each write bumps
 * `version` in the `WHERE` clause, which turns a stale edit into a conflict
 * instead of a silent overwrite.
 */

const LISTINGS = schema.listings;
const SUMMARY = schema.listingSummary;
const IMAGES = schema.listingImages;
const UNITS = schema.units;
const AUDIT = schema.listingAuditLog;
const JOBS = schema.mediaJobs;
const VIDEOS = schema.listingVideos;

const PAGE_SIZE = 20;

/**
 * Building photos and unit photos have independent order and cover slots.
 * `unitId === null` scopes a query to the listing's own gallery.
 */
function imageScope(listingId: string, unitId: string | null): SQL {
  return unitId
    ? (and(eq(IMAGES.listingId, listingId), eq(IMAGES.unitId, unitId)) as SQL)
    : (and(eq(IMAGES.listingId, listingId), isNull(IMAGES.unitId)) as SQL);
}

type ListingRow = typeof LISTINGS.$inferSelect;
type ImageRow = typeof IMAGES.$inferSelect;
type UnitRow = typeof UNITS.$inferSelect;
type VideoRow = typeof VIDEOS.$inferSelect;

export type AdminWriteResult =
  | { status: "ok"; listing: AdminListing }
  | { status: "conflict" }
  | { status: "notFound" };

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

function dateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function isoOrNull(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

function unitFromRow(row: UnitRow, images: readonly ImageRow[]): AdminUnit {
  return {
    id: row.id,
    name: row.name,
    floor: row.floor,
    descriptionVi: row.descriptionVi ?? "",
    descriptionEn: row.descriptionEn ?? "",
    beds: row.beds,
    baths: row.baths,
    areaM2: row.areaM2,
    priceVnd: row.priceVnd,
    status: row.status as AdminUnit["status"],
    ownerType: row.ownerType as AdminUnit["ownerType"],
    views: row.views as ViewId[],
    features: row.features as AdminUnit["features"],
    sortOrder: row.sortOrder,
    images: images.map(imageFromRow),
  };
}

function imageFromRow(row: ImageRow): AdminImage {
  return {
    id: row.id,
    listingId: row.listingId,
    unitId: row.unitId,
    storageKey: row.storageKey,
    originalKey: row.originalKey,
    externalUrl: row.externalUrl,
    width: row.width,
    height: row.height,
    blurDataUrl: row.blurDataUrl,
    pending: row.pending,
    altVi: row.altVi,
    altEn: row.altEn,
    sortOrder: row.sortOrder,
    isCover: row.isCover,
  };
}

function videoFromRow(row: VideoRow): AdminVideo {
  return {
    id: row.id,
    listingId: row.listingId,
    provider: row.provider as AdminVideo["provider"],
    storageKey: row.storageKey,
    posterKey: row.posterKey,
    sourceUrl: row.sourceUrl,
    titleVi: row.titleVi ?? "",
    titleEn: row.titleEn ?? "",
    durationSeconds: row.durationSeconds,
    width: row.width,
    height: row.height,
    sizeBytes: row.sizeBytes,
    sortOrder: row.sortOrder,
  };
}

function listingFromRows(
  row: ListingRow,
  units: readonly UnitRow[],
  images: readonly ImageRow[],
  unitImages: ReadonlyMap<string, ImageRow[]>,
  videos: readonly VideoRow[],
): AdminListing {
  return {
    id: row.id,
    slug: row.slug,
    kind: row.kind as AdminListing["kind"],
    listingType: row.listingType as AdminListingType,
    propertyType: row.propertyType as PropertyType,
    districtId: row.districtId as DistrictId,
    titleVi: row.titleVi,
    titleEn: row.titleEn,
    descriptionVi: row.descriptionVi,
    descriptionEn: row.descriptionEn,
    street: row.street,
    ward: row.ward,
    lat: row.lat,
    lng: row.lng,
    listedAt: dateOnly(row.listedAt),
    featured: row.featured,
    status: row.status as AdminListingStatus,
    publishedAt: isoOrNull(row.publishedAt),
    archivedAt: isoOrNull(row.archivedAt),
    version: row.version,
    priceVnd: row.priceVnd,
    areaM2: row.areaM2,
    beds: row.beds,
    baths: row.baths,
    websiteUrl: row.websiteUrl,
    amenities: row.amenities as Amenity[],
    views: row.views as ViewId[],
    units: units.map((unit) =>
      unitFromRow(unit, unitImages.get(unit.id) ?? []),
    ),
    images: images.map(imageFromRow),
    videos: videos.map(videoFromRow),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function searchCondition(query: string): SQL | undefined {
  const normalized = normalizeSearchText(query);

  if (!normalized) {
    return undefined;
  }

  const tokens = normalized.split(" ").filter(Boolean);
  const textConditions = tokens.map(
    (token) =>
      sql`${LISTINGS.searchText} like ${`%${escapeLike(token)}%`} escape '\\'`,
  );
  const slugPattern = `%${escapeLike(normalized)}%`;

  return or(
    ilike(LISTINGS.slug, slugPattern),
    ilike(LISTINGS.titleVi, `%${query.trim()}%`),
    ilike(LISTINGS.titleEn, `%${query.trim()}%`),
    and(...textConditions),
  );
}

function listConditions(filters: AdminListingFilters): SQL[] {
  const conditions: SQL[] = [];

  if (filters.status && filters.status !== "all") {
    conditions.push(eq(LISTINGS.status, filters.status));
  }

  if (filters.kind && filters.kind !== "all") {
    conditions.push(eq(LISTINGS.kind, filters.kind));
  }

  const search = filters.q ? searchCondition(filters.q) : undefined;

  if (search) {
    conditions.push(search);
  }

  return conditions;
}

type SearchableInput = Pick<
  ListingInput,
  | "kind"
  | "propertyType"
  | "titleVi"
  | "titleEn"
  | "descriptionVi"
  | "descriptionEn"
  | "street"
  | "ward"
  | "districtId"
  | "amenities"
  | "views"
>;

function searchTextFor(input: SearchableInput): string {
  return buildListingSearchText({
    kind: input.kind,
    propertyType: input.propertyType,
    title: { vi: input.titleVi, en: input.titleEn },
    description: { vi: input.descriptionVi, en: input.descriptionEn },
    address: {
      street: input.street,
      ward: input.ward,
      district: input.districtId as DistrictId,
    },
    amenities: input.amenities,
    views: input.views,
  });
}

function listedAtDate(value: string): Date {
  return value
    ? new Date(`${value}T00:00:00.000Z`)
    : new Date(new Date().toISOString().slice(0, 10) + "T00:00:00.000Z");
}

function listingValues(input: ListingInput, slug: string) {
  const isSingle = input.listingType === "single";

  return {
    slug,
    kind: input.kind,
    listingType: input.listingType,
    propertyType: input.propertyType,
    districtId: input.districtId,
    titleVi: input.titleVi,
    titleEn: input.titleEn,
    descriptionVi: input.descriptionVi,
    descriptionEn: input.descriptionEn,
    street: input.street,
    ward: input.ward,
    lat: input.lat,
    lng: input.lng,
    listedAt: listedAtDate(input.listedAt),
    featured: input.featured,
    priceVnd: isSingle ? input.priceVnd : null,
    areaM2: isSingle ? input.areaM2 : null,
    beds: isSingle ? (input.beds ?? 0) : null,
    baths: isSingle ? (input.baths ?? 0) : null,
    websiteUrl: input.websiteUrl || null,
    amenities: input.amenities,
    views: input.views,
    searchText: searchTextFor(input),
    updatedAt: new Date(),
  } as const;
}

export function createAdminRepository(db: Database) {
  async function loadListing(id: string): Promise<AdminListing | null> {
    const [row] = await db
      .select()
      .from(LISTINGS)
      .where(eq(LISTINGS.id, id))
      .limit(1);

    if (!row) {
      return null;
    }

    const [units, images, unitImageRows, videos] = await Promise.all([
      db
        .select()
        .from(UNITS)
        .where(eq(UNITS.listingId, id))
        .orderBy(asc(UNITS.sortOrder)),
      db
        .select()
        .from(IMAGES)
        .where(and(eq(IMAGES.listingId, id), isNull(IMAGES.unitId)))
        .orderBy(asc(IMAGES.sortOrder)),
      db
        .select()
        .from(IMAGES)
        .where(and(eq(IMAGES.listingId, id), isNotNull(IMAGES.unitId)))
        .orderBy(asc(IMAGES.sortOrder)),
      db
        .select()
        .from(VIDEOS)
        .where(eq(VIDEOS.listingId, id))
        .orderBy(asc(VIDEOS.sortOrder)),
    ]);

    const unitImages = new Map<string, ImageRow[]>();

    for (const image of unitImageRows) {
      if (!image.unitId) {
        continue;
      }

      const rows = unitImages.get(image.unitId) ?? [];

      rows.push(image);
      unitImages.set(image.unitId, rows);
    }

    return listingFromRows(row, units, images, unitImages, videos);
  }

  async function list(
    filters: AdminListingFilters = {},
  ): Promise<AdminListingPage> {
    const page = Math.max(1, Math.trunc(filters.page ?? 1));
    const conditions = listConditions(filters);
    const where = conditions.length ? and(...conditions) : undefined;
    const imageCount = sql<number>`(
      select count(*)::int from ${IMAGES}
      where ${IMAGES.listingId} = ${LISTINGS.id}
        and ${IMAGES.pending} = false
    )`;

    const [rows, countRows] = await Promise.all([
      db
        .select({
          listing: LISTINGS,
          minPriceVnd: SUMMARY.minPriceVnd,
          maxPriceVnd: SUMMARY.maxPriceVnd,
          imageCount,
        })
        .from(LISTINGS)
        .innerJoin(SUMMARY, eq(SUMMARY.id, LISTINGS.id))
        .where(where)
        .orderBy(desc(LISTINGS.updatedAt), asc(LISTINGS.slug))
        .limit(PAGE_SIZE)
        .offset((page - 1) * PAGE_SIZE),
      db
        .select({ value: sql<number>`count(*)::int` })
        .from(LISTINGS)
        .where(where),
    ]);

    const total = countRows[0]?.value ?? 0;
    const items: AdminListingListItem[] = rows.map(({ listing, ...extra }) => ({
      id: listing.id,
      slug: listing.slug,
      titleVi: listing.titleVi,
      titleEn: listing.titleEn,
      kind: listing.kind as AdminListingListItem["kind"],
      listingType: listing.listingType as AdminListingType,
      propertyType: listing.propertyType as PropertyType,
      status: listing.status as AdminListingStatus,
      featured: listing.featured,
      minPriceVnd: extra.minPriceVnd,
      maxPriceVnd: extra.maxPriceVnd,
      imageCount: extra.imageCount,
      updatedAt: listing.updatedAt.toISOString(),
    }));

    return {
      items,
      total,
      page,
      pageSize: PAGE_SIZE,
      totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    };
  }

  async function counts(): Promise<AdminCounts> {
    const rows = await db
      .select({
        status: LISTINGS.status,
        value: sql<number>`count(*)::int`,
      })
      .from(LISTINGS)
      .groupBy(LISTINGS.status);

    const result: AdminCounts = {
      draft: 0,
      published: 0,
      archived: 0,
      total: 0,
    };

    for (const row of rows) {
      if (row.status === "draft") result.draft = row.value;
      if (row.status === "published") result.published = row.value;
      if (row.status === "archived") result.archived = row.value;

      result.total += row.value;
    }

    return result;
  }

  async function recentAudit(limit = 10): Promise<AdminAuditEntry[]> {
    const rows = await db
      .select({
        audit: AUDIT,
        slug: LISTINGS.slug,
        titleVi: LISTINGS.titleVi,
        titleEn: LISTINGS.titleEn,
      })
      .from(AUDIT)
      .leftJoin(LISTINGS, eq(AUDIT.listingId, LISTINGS.id))
      .orderBy(desc(AUDIT.createdAt), desc(AUDIT.id))
      .limit(limit);

    return rows.map((row) => ({
      id: row.audit.id,
      listingId: row.audit.listingId,
      listingSlug: row.slug,
      listingTitleVi: row.titleVi,
      listingTitleEn: row.titleEn,
      action: row.audit.action,
      changes: row.audit.changes,
      createdAt: row.audit.createdAt.toISOString(),
    }));
  }

  async function auditForListing(
    listingId: string,
    limit = 20,
  ): Promise<AdminAuditEntry[]> {
    const rows = await db
      .select({
        audit: AUDIT,
        slug: LISTINGS.slug,
        titleVi: LISTINGS.titleVi,
        titleEn: LISTINGS.titleEn,
      })
      .from(AUDIT)
      .leftJoin(LISTINGS, eq(AUDIT.listingId, LISTINGS.id))
      .where(eq(AUDIT.listingId, listingId))
      .orderBy(desc(AUDIT.createdAt), desc(AUDIT.id))
      .limit(limit);

    return rows.map((row) => ({
      id: row.audit.id,
      listingId: row.audit.listingId,
      listingSlug: row.slug,
      listingTitleVi: row.titleVi,
      listingTitleEn: row.titleEn,
      action: row.audit.action,
      changes: row.audit.changes,
      createdAt: row.audit.createdAt.toISOString(),
    }));
  }

  async function takenSlugs(): Promise<Set<string>> {
    const rows = await db.select({ slug: LISTINGS.slug }).from(LISTINGS);

    return new Set(rows.map((row) => row.slug));
  }

  async function recordAudit(
    listingId: string | null,
    action: string,
    changes: Record<string, unknown> = {},
  ): Promise<void> {
    await db.insert(AUDIT).values({ listingId, action, changes });
  }

  async function create(
    input: ListingInput,
    slug: string,
  ): Promise<AdminListing> {
    const [row] = await db
      .insert(LISTINGS)
      .values({
        ...listingValues(input, slug),
        status: "draft",
        publishedAt: null,
        archivedAt: null,
        version: 1,
      })
      .returning();

    if (!row) {
      throw new Error("Creating a listing returned no row.");
    }

    await recordAudit(row.id, "create", {
      slug: { from: null, to: slug },
    });

    return (await loadListing(row.id))!;
  }

  async function update(
    id: string,
    expectedVersion: number,
    input: ListingInput,
    slug: string,
  ): Promise<AdminWriteResult> {
    const before = await loadListing(id);

    if (!before) {
      return { status: "notFound" };
    }

    const [row] = await db
      .update(LISTINGS)
      .set({
        ...listingValues(input, slug),
        version: sql`${LISTINGS.version} + 1`,
      })
      .where(and(eq(LISTINGS.id, id), eq(LISTINGS.version, expectedVersion)))
      .returning();

    if (!row) {
      return { status: "conflict" };
    }

    const listing = (await loadListing(id))!;
    const changes = diffAdminListing(before, listing);

    // Opening the editor and changing only the status resubmits every field.
    // If nothing actually differs, there is no edit worth logging.
    if (Object.keys(changes).length > 0) {
      await recordAudit(id, "update", changes);
    }

    return { status: "ok", listing };
  }

  async function updateStatus(
    id: string,
    expectedVersion: number,
    status: AdminListingStatus,
  ): Promise<AdminWriteResult> {
    const before = await loadListing(id);

    if (!before) {
      return { status: "notFound" };
    }

    const set: Record<string, unknown> = {
      status,
      version: sql`${LISTINGS.version} + 1`,
      updatedAt: new Date(),
    };

    if (status === "published") {
      set.publishedAt = sql`coalesce(${LISTINGS.publishedAt}, now())`;
      set.archivedAt = null;

      // YOW-0013: `listed_at` is set on first publish unless staff explicitly
      // changed it. A date still equal to the day the draft was created was
      // never edited, so stamp the publish day instead.
      if (
        !before.publishedAt &&
        before.listedAt === before.createdAt.slice(0, 10)
      ) {
        set.listedAt = sql`now()`;
      }
    } else if (status === "draft") {
      set.archivedAt = null;
    } else {
      set.archivedAt = sql`now()`;
    }

    const [row] = await db
      .update(LISTINGS)
      .set(set)
      .where(and(eq(LISTINGS.id, id), eq(LISTINGS.version, expectedVersion)))
      .returning({ id: LISTINGS.id });

    if (!row) {
      return { status: "conflict" };
    }

    const listing = (await loadListing(id))!;
    const action =
      status === "published"
        ? "publish"
        : status === "archived"
          ? "archive"
          : "unpublish";

    await recordAudit(id, action, {
      status: { from: before.status, to: status },
    });

    return { status: "ok", listing };
  }

  async function duplicate(
    id: string,
    slug: string,
  ): Promise<AdminListing | null> {
    const source = await loadListing(id);

    if (!source) {
      return null;
    }

    const [row] = await db
      .insert(LISTINGS)
      .values({
        slug,
        kind: source.kind,
        listingType: source.listingType,
        propertyType: source.propertyType,
        districtId: source.districtId,
        titleVi: source.titleVi,
        titleEn: source.titleEn,
        descriptionVi: source.descriptionVi,
        descriptionEn: source.descriptionEn,
        street: source.street,
        ward: source.ward,
        lat: source.lat,
        lng: source.lng,
        listedAt: new Date(`${source.listedAt}T00:00:00.000Z`),
        featured: false,
        status: "draft",
        publishedAt: null,
        archivedAt: null,
        version: 1,
        priceVnd: source.priceVnd,
        areaM2: source.areaM2,
        beds: source.beds,
        baths: source.baths,
        websiteUrl: source.websiteUrl,
        amenities: source.amenities,
        views: source.views,
        searchText: searchTextFor(source),
      })
      .returning({ id: LISTINGS.id });

    if (!row) {
      throw new Error("Duplicating a listing returned no row.");
    }

    let copiedUnitByOrder = new Map<number, string>();

    if (source.units.length > 0) {
      const copiedUnits = await db
        .insert(UNITS)
        .values(
          source.units.map((unit, index) => ({
            listingId: row.id,
            name: unit.name,
            floor: unit.floor,
            descriptionVi: unit.descriptionVi,
            descriptionEn: unit.descriptionEn,
            beds: unit.beds,
            baths: unit.baths,
            areaM2: unit.areaM2,
            priceVnd: unit.priceVnd,
            status: unit.status,
            ownerType: unit.ownerType,
            views: unit.views,
            features: unit.features,
            sortOrder: index,
          })),
        )
        .returning({ id: UNITS.id, sortOrder: UNITS.sortOrder });
      copiedUnitByOrder = new Map(
        copiedUnits.map((unit) => [unit.sortOrder, unit.id]),
      );
    }

    const imagesToCopy = source.images.filter((image) => !image.pending);

    if (imagesToCopy.length > 0) {
      await db.insert(IMAGES).values(
        imagesToCopy.map((image, index) => ({
          listingId: row.id,
          unitId: null,
          storageKey: image.storageKey,
          originalKey: image.originalKey,
          externalUrl: image.externalUrl,
          width: image.width,
          height: image.height,
          blurDataUrl: image.blurDataUrl,
          pending: false,
          altVi: image.altVi,
          altEn: image.altEn,
          sortOrder: index,
          isCover: index === 0,
        })),
      );
    }

    const unitImagesToCopy = source.units.flatMap((unit, unitIndex) =>
      unit.images
        .filter((image) => !image.pending)
        .map((image, imageIndex) => ({
          listingId: row.id,
          unitId: copiedUnitByOrder.get(unitIndex) ?? null,
          storageKey: image.storageKey,
          originalKey: image.originalKey,
          externalUrl: image.externalUrl,
          width: image.width,
          height: image.height,
          blurDataUrl: image.blurDataUrl,
          pending: false,
          altVi: image.altVi,
          altEn: image.altEn,
          sortOrder: imageIndex,
          isCover: imageIndex === 0,
        })),
    );

    if (unitImagesToCopy.length > 0) {
      await db.insert(IMAGES).values(unitImagesToCopy);
    }

    if (source.videos.length > 0) {
      await db.insert(VIDEOS).values(
        source.videos.slice(0, 3).map((video, index) => ({
          listingId: row.id,
          provider: video.provider,
          storageKey: video.storageKey,
          posterKey: video.posterKey,
          sourceUrl: null,
          titleVi: video.titleVi || null,
          titleEn: video.titleEn || null,
          durationSeconds: video.durationSeconds,
          width: video.width,
          height: video.height,
          sizeBytes: video.sizeBytes,
          sortOrder: index,
        })),
      );
    }

    await recordAuditSafely(row.id, "duplicate", {
      source: { from: null, to: source.id },
      slug: { from: null, to: slug },
    });

    return loadListing(row.id);
  }

  /**
   * Hard delete. Floor plans, images and media jobs cascade with the row; the
   * audit entry keeps a snapshot because its `listing_id` is set to null.
   */
  async function remove(id: string): Promise<AdminListing | null> {
    const before = await loadListing(id);

    if (!before) {
      return null;
    }

    const [row] = await db
      .delete(LISTINGS)
      .where(eq(LISTINGS.id, id))
      .returning({ id: LISTINGS.id });

    if (!row) {
      return null;
    }

    await recordAuditSafely(null, "delete", {
      deletedListing: {
        id: before.id,
        slug: before.slug,
        titleVi: before.titleVi,
        titleEn: before.titleEn,
      },
      status: { from: before.status, to: null },
      images: { from: before.images.length, to: 0 },
      videos: { from: before.videos.length, to: 0 },
      units: { from: before.units.length, to: 0 },
    });

    return before;
  }

  async function recordAuditSafely(
    listingId: string | null,
    action: string,
    changes: Record<string, unknown>,
  ) {
    try {
      await recordAudit(listingId, action, changes);
    } catch {
      // The audit write must not undo a successful listing write; the action
      // surfaces a generic failure only when the data write itself fails.
    }
  }

  async function replaceUnits(
    id: string,
    expectedVersion: number,
    units: readonly UnitInput[],
  ): Promise<AdminWriteResult> {
    const before = await loadListing(id);
    const [row] = await db
      .update(LISTINGS)
      .set({
        version: sql`${LISTINGS.version} + 1`,
        updatedAt: new Date(),
      })
      .where(and(eq(LISTINGS.id, id), eq(LISTINGS.version, expectedVersion)))
      .returning({ id: LISTINGS.id });

    if (!row) {
      return (await loadListing(id))
        ? { status: "conflict" }
        : { status: "notFound" };
    }

    // The editor submits the full unit list, in display order. Keep ids for
    // existing rows so unit URLs and unit photos survive an edit; rows omitted
    // from the payload are deleted (their photos cascade).
    const previous = before?.units ?? [];
    const previousById = new Map(previous.map((unit) => [unit.id, unit]));
    const keptIds = new Set<string>();

    for (const [index, unit] of units.entries()) {
      const values = {
        name: unit.name,
        floor: unit.floor,
        descriptionVi: unit.descriptionVi || null,
        descriptionEn: unit.descriptionEn || null,
        beds: unit.beds,
        baths: unit.baths,
        areaM2: unit.areaM2,
        priceVnd: unit.priceVnd,
        status: unit.status,
        ownerType: unit.ownerType,
        views: unit.views,
        features: unit.features,
        sortOrder: index,
      };

      if (unit.id && previousById.has(unit.id)) {
        keptIds.add(unit.id);
        await db
          .update(UNITS)
          .set(values)
          .where(and(eq(UNITS.id, unit.id), eq(UNITS.listingId, id)));
      } else {
        await db.insert(UNITS).values({ listingId: id, ...values });
      }
    }

    const removedIds = previous
      .filter((unit) => !keptIds.has(unit.id))
      .map((unit) => unit.id);

    if (removedIds.length > 0) {
      await db.delete(UNITS).where(inArray(UNITS.id, removedIds));
    }

    const unitsChanged =
      previous.length !== units.length ||
      units.some((unit, index) => {
        const current = previous[index];

        return (
          !current ||
          current.name !== unit.name ||
          current.floor !== unit.floor ||
          current.descriptionVi !== unit.descriptionVi ||
          current.descriptionEn !== unit.descriptionEn ||
          current.beds !== unit.beds ||
          current.baths !== unit.baths ||
          current.areaM2 !== unit.areaM2 ||
          current.priceVnd !== unit.priceVnd ||
          current.status !== unit.status ||
          current.ownerType !== unit.ownerType ||
          current.views.join("|") !== unit.views.join("|") ||
          current.features.join("|") !== unit.features.join("|")
        );
      });

    if (unitsChanged) {
      const available = units.filter(
        (unit) => unit.status === "available",
      ).length;

      await recordAudit(id, "units", {
        count: { from: previous.length, to: units.length },
        unitsAvailable: {
          from: previous.filter((unit) => unit.status === "available").length,
          to: available,
        },
      });
    }

    return { status: "ok", listing: (await loadListing(id))! };
  }

  async function touchListing(id: string): Promise<void> {
    await db
      .update(LISTINGS)
      .set({ updatedAt: new Date() })
      .where(eq(LISTINGS.id, id));
  }

  async function getImage(id: string): Promise<AdminImage | null> {
    const [row] = await db
      .select()
      .from(IMAGES)
      .where(eq(IMAGES.id, id))
      .limit(1);

    return row ? imageFromRow(row) : null;
  }

  async function updateImageAlt(
    id: string,
    altVi: string,
    altEn: string,
  ): Promise<AdminImage | null> {
    const before = await getImage(id);

    if (!before) {
      return null;
    }

    const [row] = await db
      .update(IMAGES)
      .set({ altVi, altEn })
      .where(eq(IMAGES.id, id))
      .returning();

    if (!row) {
      return null;
    }

    await touchListing(row.listingId);
    await recordAudit(row.listingId, "image_update", {
      imageId: { from: id, to: id },
      altVi: { from: before.altVi, to: altVi },
      altEn: { from: before.altEn, to: altEn },
    });

    return imageFromRow(row);
  }

  async function setCoverImage(id: string): Promise<AdminImage | null> {
    const image = await getImage(id);

    if (!image) {
      return null;
    }

    await db
      .update(IMAGES)
      .set({ isCover: false })
      .where(imageScope(image.listingId, image.unitId));

    const [row] = await db
      .update(IMAGES)
      .set({ isCover: true })
      .where(eq(IMAGES.id, id))
      .returning();

    if (!row) {
      return null;
    }

    await touchListing(row.listingId);
    await recordAudit(row.listingId, "image_update", {
      imageId: { from: id, to: id },
      isCover: { from: image.isCover, to: true },
    });

    return imageFromRow(row);
  }

  async function moveImage(
    id: string,
    direction: "up" | "down",
  ): Promise<boolean> {
    const image = await getImage(id);

    if (!image) {
      return false;
    }

    const listingId = image.listingId;
    const rows = await db
      .select()
      .from(IMAGES)
      .where(imageScope(listingId, image.unitId))
      .orderBy(asc(IMAGES.sortOrder));
    const index = rows.findIndex((row) => row.id === id);
    const neighbourIndex = direction === "up" ? index - 1 : index + 1;

    if (index < 0 || neighbourIndex < 0 || neighbourIndex >= rows.length) {
      return false;
    }

    const current = rows[index]!;
    const neighbour = rows[neighbourIndex]!;

    // `(listing_id, sort_order)` is unique; a direct two-row swap can be
    // rejected mid-statement. Park the current row on a temporary order.
    await db
      .update(IMAGES)
      .set({ sortOrder: -1 })
      .where(eq(IMAGES.id, current.id));
    await db
      .update(IMAGES)
      .set({ sortOrder: current.sortOrder })
      .where(eq(IMAGES.id, neighbour.id));
    await db
      .update(IMAGES)
      .set({ sortOrder: neighbour.sortOrder })
      .where(eq(IMAGES.id, current.id));

    await touchListing(listingId);
    await recordAudit(listingId, "image_update", {
      imageId: { from: id, to: id },
      sortOrder: { from: current.sortOrder, to: neighbour.sortOrder },
    });

    return true;
  }

  async function getVideo(id: string): Promise<AdminVideo | null> {
    const [row] = await db.select().from(VIDEOS).where(eq(VIDEOS.id, id));

    return row ? videoFromRow(row) : null;
  }

  async function updateVideoTitles(
    id: string,
    titleVi: string,
    titleEn: string,
  ): Promise<AdminVideo | null> {
    const before = await getVideo(id);

    if (!before) {
      return null;
    }

    const [row] = await db
      .update(VIDEOS)
      .set({ titleVi: titleVi || null, titleEn: titleEn || null })
      .where(eq(VIDEOS.id, id))
      .returning();

    if (!row) {
      return null;
    }

    await touchListing(row.listingId);
    await recordAudit(row.listingId, "video_update", {
      videoId: { from: id, to: id },
      titleVi: { from: before.titleVi, to: titleVi },
      titleEn: { from: before.titleEn, to: titleEn },
    });

    return videoFromRow(row);
  }

  async function moveVideo(
    id: string,
    direction: "up" | "down",
  ): Promise<boolean> {
    const video = await getVideo(id);

    if (!video) {
      return false;
    }

    const rows = await db
      .select()
      .from(VIDEOS)
      .where(eq(VIDEOS.listingId, video.listingId))
      .orderBy(asc(VIDEOS.sortOrder));
    const index = rows.findIndex((row) => row.id === id);
    const neighbourIndex = direction === "up" ? index - 1 : index + 1;

    if (index < 0 || neighbourIndex < 0 || neighbourIndex >= rows.length) {
      return false;
    }

    const current = rows[index]!;
    const neighbour = rows[neighbourIndex]!;

    await db.update(VIDEOS).set({ sortOrder: -1 }).where(eq(VIDEOS.id, id));
    await db
      .update(VIDEOS)
      .set({ sortOrder: current.sortOrder })
      .where(eq(VIDEOS.id, neighbour.id));
    await db
      .update(VIDEOS)
      .set({ sortOrder: neighbour.sortOrder })
      .where(eq(VIDEOS.id, id));

    await touchListing(video.listingId);
    await recordAudit(video.listingId, "video_update", {
      videoId: { from: id, to: id },
      sortOrder: { from: current.sortOrder, to: neighbour.sortOrder },
    });

    return true;
  }

  async function deleteVideo(id: string): Promise<AdminVideo | null> {
    const [row] = await db.delete(VIDEOS).where(eq(VIDEOS.id, id)).returning();

    if (!row) {
      return null;
    }

    await touchListing(row.listingId);
    await recordAudit(row.listingId, "video_delete", {
      videoId: { from: id, to: null },
      storageKey: { from: row.storageKey, to: null },
    });

    return videoFromRow(row);
  }

  async function countVideos(listingId: string): Promise<number> {
    const [row] = await db
      .select({ value: sql<number>`count(*)::int` })
      .from(VIDEOS)
      .where(eq(VIDEOS.listingId, listingId));

    return row?.value ?? 0;
  }

  async function isVideoSourceShared(video: {
    storageKey: string;
    posterKey: string;
  }): Promise<boolean> {
    const [row] = await db
      .select({ value: sql<number>`count(*)::int` })
      .from(VIDEOS)
      .where(
        or(
          eq(VIDEOS.storageKey, video.storageKey),
          eq(VIDEOS.posterKey, video.posterKey),
        ),
      );

    return (row?.value ?? 0) > 1;
  }

  async function deleteImage(id: string): Promise<AdminImage | null> {
    const [row] = await db.delete(IMAGES).where(eq(IMAGES.id, id)).returning();

    if (!row) {
      return null;
    }

    await touchListing(row.listingId);
    await recordAudit(row.listingId, "image_delete", {
      imageId: { from: id, to: null },
      storageKey: { from: row.storageKey, to: null },
    });

    return imageFromRow(row);
  }

  /**
   * Commit the editor's photo list: order, cover, alt text, deletions and the
   * pending flag. Called by the one Save action, never per button.
   */
  async function applyImageChanges(
    listingId: string,
    changes: readonly ListingImageInput[],
    unitId: string | null = null,
  ): Promise<{ deleted: AdminImage[] }> {
    const rows = await db
      .select()
      .from(IMAGES)
      .where(imageScope(listingId, unitId))
      .orderBy(asc(IMAGES.sortOrder));
    const byId = new Map(rows.map((row) => [row.id, row]));
    const deletedRows = changes
      .filter((change) => change.deleted)
      .map((change) => byId.get(change.id))
      .filter((row): row is ImageRow => Boolean(row));
    const deletedIds = new Set(deletedRows.map((row) => row.id));
    const kept = changes
      .filter((change) => !change.deleted)
      .map((change) => ({ change, row: byId.get(change.id) }))
      .filter((entry): entry is { change: ListingImageInput; row: ImageRow } =>
        Boolean(entry.row),
      );

    const coverIndex = Math.max(
      0,
      kept.findIndex((entry) => entry.change.isCover),
    );

    // A status-only save resubmits the unchanged photo list, so compare the
    // before/after state and only log real edits.
    const previousOrder = rows
      .filter((row) => !deletedIds.has(row.id))
      .map((row) => row.id);
    const nextOrder = kept.map((entry) => entry.row.id);
    const orderChanged = previousOrder.join("|") !== nextOrder.join("|");
    const coverBefore = rows.find((row) => row.isCover)?.id ?? null;
    const coverAfter = kept[coverIndex]?.row.id ?? null;
    const altsChanged = kept.some(
      ({ change, row }) =>
        change.altVi !== row.altVi || change.altEn !== row.altEn,
    );

    if (deletedRows.length > 0) {
      await db.delete(IMAGES).where(
        inArray(
          IMAGES.id,
          deletedRows.map((row) => row.id),
        ),
      );
    }

    // Park every kept row outside the current range before assigning the final
    // unique (listing_id, sort_order) values.
    for (const [index, entry] of kept.entries()) {
      await db
        .update(IMAGES)
        .set({
          sortOrder: 10_000 + index,
          altVi: entry.change.altVi,
          altEn: entry.change.altEn,
          isCover: false,
          pending: false,
        })
        .where(eq(IMAGES.id, entry.row.id));
    }

    for (const [index, entry] of kept.entries()) {
      await db
        .update(IMAGES)
        .set({ sortOrder: index, isCover: index === coverIndex })
        .where(eq(IMAGES.id, entry.row.id));
    }

    await touchListing(listingId);

    const auditChanges: Record<string, { from: unknown; to: unknown }> = {};

    if (deletedRows.length > 0) {
      auditChanges.deleted = { from: deletedRows.map((row) => row.id), to: [] };
    }

    if (orderChanged) {
      auditChanges.order = { from: previousOrder, to: nextOrder };
    }

    if (coverBefore !== coverAfter) {
      auditChanges.cover = { from: coverBefore, to: coverAfter };
    }

    if (altsChanged) {
      auditChanges.alt = {
        from: null,
        to: kept
          .filter(
            ({ change, row }) =>
              change.altVi !== row.altVi || change.altEn !== row.altEn,
          )
          .map((entry) => entry.row.id),
      };
    }

    if (Object.keys(auditChanges).length > 0) {
      await recordAuditSafely(listingId, "image_update", auditChanges);
    }

    return { deleted: deletedRows.map(imageFromRow) };
  }

  async function insertImage(
    listingId: string,
    image: {
      storageKey: string;
      originalKey: string;
      width: number;
      height: number;
      blurDataUrl: string;
      altVi?: string;
      altEn?: string;
    },
    options: { pending?: boolean; unitId?: string | null } = {},
  ): Promise<AdminImage> {
    const unitId = options.unitId ?? null;
    const [aggregate] = await db
      .select({
        count: sql<number>`count(*)::int`,
        maxOrder: sql<number>`coalesce(max(${IMAGES.sortOrder}), -1)::int`,
      })
      .from(IMAGES)
      .where(imageScope(listingId, unitId));
    const [listing] = await db
      .select({ titleVi: LISTINGS.titleVi, titleEn: LISTINGS.titleEn })
      .from(LISTINGS)
      .where(eq(LISTINGS.id, listingId))
      .limit(1);
    const [row] = await db
      .insert(IMAGES)
      .values({
        listingId,
        unitId,
        storageKey: image.storageKey,
        originalKey: image.originalKey,
        externalUrl: null,
        width: image.width,
        height: image.height,
        blurDataUrl: image.blurDataUrl,
        pending: options.pending ?? false,
        altVi: image.altVi ?? listing?.titleVi ?? "",
        altEn: image.altEn ?? listing?.titleEn ?? "",
        sortOrder: (aggregate?.maxOrder ?? -1) + 1,
        isCover: (aggregate?.count ?? 0) === 0,
      })
      .returning();

    if (!row) {
      throw new Error("Inserting an image returned no row.");
    }

    await touchListing(listingId);
    await recordAuditSafely(listingId, "image_add", {
      storageKey: { from: null, to: image.storageKey },
    });

    return imageFromRow(row);
  }

  /** True when another row still points at the same R2 objects. */
  async function isImageSourceShared(image: {
    storageKey: string | null;
    originalKey: string | null;
  }): Promise<boolean> {
    const conditions: SQL[] = [];

    if (image.storageKey) {
      conditions.push(eq(IMAGES.storageKey, image.storageKey));
    }

    if (image.originalKey) {
      conditions.push(eq(IMAGES.originalKey, image.originalKey));
    }

    if (conditions.length === 0) {
      return false;
    }

    const [row] = await db
      .select({ id: IMAGES.id })
      .from(IMAGES)
      .where(or(...conditions))
      .limit(1);

    return Boolean(row);
  }

  async function unfinishedMediaJobs(
    listingId: string,
    limit = 10,
  ): Promise<AdminMediaJob[]> {
    const rows = await db
      .select()
      .from(JOBS)
      .where(and(eq(JOBS.listingId, listingId), ne(JOBS.status, "ready")))
      .orderBy(desc(JOBS.createdAt))
      .limit(limit);

    return rows.map(jobFromRow);
  }

  async function countImages(listingId: string): Promise<number> {
    const [row] = await db
      .select({ value: sql<number>`count(*)::int` })
      .from(IMAGES)
      .where(eq(IMAGES.listingId, listingId));

    return row?.value ?? 0;
  }

  /* ------------------------------- media jobs ------------------------------ */

  async function createMediaJob(
    listingId: string,
    originalKey: string,
    unitId: string | null = null,
  ): Promise<AdminMediaJob> {
    const [row] = await db
      .insert(JOBS)
      .values({ listingId, unitId, originalKey })
      .returning();

    if (!row) {
      throw new Error("Creating a media job returned no row.");
    }

    return jobFromRow(row);
  }

  async function getMediaJob(id: string): Promise<AdminMediaJob | null> {
    const [row] = await db.select().from(JOBS).where(eq(JOBS.id, id)).limit(1);

    return row ? jobFromRow(row) : null;
  }

  async function markMediaJob(
    id: string,
    status: AdminMediaJobStatus,
    error: string | null = null,
    originalKey?: string,
  ): Promise<void> {
    await db
      .update(JOBS)
      .set({
        status,
        error,
        ...(originalKey ? { originalKey } : {}),
      })
      .where(eq(JOBS.id, id));
  }

  /**
   * Atomically take ownership of a queued/failed job. Two parallel processing
   * requests cannot both insert an image for the same original.
   */
  async function claimMediaJob(id: string): Promise<boolean> {
    const rows = await db
      .update(JOBS)
      .set({
        status: "processing",
        error: null,
        attempts: sql`${JOBS.attempts} + 1`,
      })
      .where(and(eq(JOBS.id, id), inArray(JOBS.status, ["queued", "failed"])))
      .returning({ id: JOBS.id });

    return rows.length > 0;
  }

  return {
    list,
    counts,
    recentAudit,
    auditForListing,
    getById: loadListing,
    takenSlugs,
    recordAudit,
    create,
    update,
    updateStatus,
    duplicate,
    remove,
    replaceUnits,
    getImage,
    updateImageAlt,
    setCoverImage,
    moveImage,
    deleteImage,
    getVideo,
    updateVideoTitles,
    moveVideo,
    deleteVideo,
    countVideos,
    isVideoSourceShared,
    insertImage,
    applyImageChanges,
    countImages,
    isImageSourceShared,
    unfinishedMediaJobs,
    createMediaJob,
    getMediaJob,
    markMediaJob,
    claimMediaJob,
  };
}

function jobFromRow(row: typeof JOBS.$inferSelect): AdminMediaJob {
  return {
    id: row.id,
    listingId: row.listingId,
    unitId: row.unitId,
    originalKey: row.originalKey,
    status: row.status as AdminMediaJobStatus,
    error: row.error,
    attempts: row.attempts,
    createdAt: row.createdAt.toISOString(),
  };
}

export type AdminRepository = ReturnType<typeof createAdminRepository>;
