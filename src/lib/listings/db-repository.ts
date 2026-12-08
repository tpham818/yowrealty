import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  lt,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

import type { Locale } from "@/i18n/routing";
import * as schema from "@/lib/db/schema";
import { getDistrict } from "@/lib/data/districts";
import { normalizeSearchText } from "@/lib/filters/text";
import { resolveMediaUrl, resolveStoredMediaUrl } from "@/lib/media/url";
import type {
  FakenessLevel,
  UnavailableReportLevel,
} from "@/lib/trust/fakeness";
import { unavailableReportLevel } from "@/lib/trust/fakeness";
import {
  isListingPubliclyVisible,
  publicListingCondition,
} from "@/lib/trust/visibility";
import type {
  Amenity,
  BuildingListing,
  District,
  DistrictId,
  Listing,
  ListingFilters,
  ListingImage,
  ListingKind,
  ListingSort,
  ListingVideo,
  PropertyType,
  Unit,
  UnitFeature,
  UnitOwnerType,
  UnitStatus,
  ViewId,
} from "@/types/listing";

import {
  decodeCursor,
  encodeCursor,
  RESULTS_PAGE_SIZE,
  type ListingCursor,
  type ListingPage,
} from "./pagination";
import { getListingSummary } from "./summary";

/**
 * Postgres implementation of the listing repository.
 *
 * Every public read filters `status = 'published'`; draft and archived rows
 * are only reachable through the dashboard (YOW-0015). Filtering, sorting and
 * pagination are SQL operations over the materialized `listing_summary` view.
 *
 * The Neon HTTP driver has no transactions, which is fine for reads. Writes
 * (seed, dashboard) use a pooled connection and refresh the summary view.
 */

export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

type ListingRow = typeof schema.listings.$inferSelect;
type ImageRow = typeof schema.listingImages.$inferSelect;
type UnitRow = typeof schema.units.$inferSelect;
type VideoRow = typeof schema.listingVideos.$inferSelect;

export interface PageOptions {
  cursor?: string | null;
  limit?: number;
}

const SUMMARY = schema.listingSummary;
const LISTINGS = schema.listings;

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

function searchCondition(query: string): SQL | undefined {
  const normalized = normalizeSearchText(query);

  if (!normalized) {
    return undefined;
  }

  const tokens = normalized.split(" ").filter(Boolean);
  const likeConditions = tokens.map(
    (token) =>
      sql`${LISTINGS.searchText} like ${`%${escapeLike(token)}%`} escape '\\'`,
  );
  const fullText = sql`listings.search_vector @@ websearch_to_tsquery('simple', ${normalized})`;

  return or(fullText, and(...likeConditions));
}

function buildConditions(
  filters: ListingFilters,
  options: { includeUnpublished?: boolean } = {},
): SQL[] {
  const conditions: SQL[] = [];

  if (!options.includeUnpublished) {
    conditions.push(publicListingCondition());
  }

  if (filters.kind) {
    conditions.push(eq(LISTINGS.kind, filters.kind));
  }

  const q = filters.q ? searchCondition(filters.q) : undefined;
  if (q) {
    conditions.push(q);
  }

  const keywords = filters.keywords
    ? searchCondition(filters.keywords)
    : undefined;
  if (keywords) {
    conditions.push(keywords);
  }

  if (filters.minPrice !== undefined) {
    conditions.push(sql`${SUMMARY.maxPriceVnd} >= ${filters.minPrice}`);
  }

  if (filters.maxPrice !== undefined) {
    conditions.push(sql`${SUMMARY.minPriceVnd} <= ${filters.maxPrice}`);
  }

  if (filters.minArea !== undefined) {
    conditions.push(sql`${SUMMARY.maxAreaM2} >= ${filters.minArea}`);
  }

  if (filters.maxArea !== undefined) {
    conditions.push(sql`${SUMMARY.minAreaM2} <= ${filters.maxArea}`);
  }

  if (filters.beds !== undefined) {
    conditions.push(sql`${SUMMARY.maxBeds} >= ${filters.beds}`);
  }

  if (filters.baths !== undefined) {
    conditions.push(sql`${SUMMARY.maxBaths} >= ${filters.baths}`);
  }

  if (filters.types?.length) {
    conditions.push(inArray(LISTINGS.propertyType, filters.types));
  }

  for (const amenity of filters.amenities ?? []) {
    conditions.push(sql`${amenity} = any(${LISTINGS.amenities})`);
  }

  for (const view of filters.views ?? []) {
    conditions.push(sql`${view} = any(${LISTINGS.views})`);
  }

  if (filters.district) {
    conditions.push(eq(LISTINGS.districtId, filters.district));
  }

  if (filters.featured !== undefined) {
    conditions.push(eq(LISTINGS.featured, filters.featured));
  }

  if (filters.hideFake) {
    conditions.push(eq(LISTINGS.fakenessLevel, "green"));
  }

  if (filters.hideStale) {
    conditions.push(gt(LISTINGS.availabilityScore, 0.05));
  }

  if (filters.hideUnavailableReports) {
    conditions.push(eq(LISTINGS.validUnavailableReports, 0));
  }

  return conditions;
}

function sortOrder(sort: ListingSort): SQL[] {
  const slugC = sql`${LISTINGS.slug} collate "C"`;

  switch (sort) {
    case "newest":
      return [desc(LISTINGS.listedAt), slugC];
    case "price-asc":
      return [asc(SUMMARY.minPriceVnd), slugC];
    case "price-desc":
      return [desc(SUMMARY.maxPriceVnd), slugC];
    case "recommended":
      return [desc(LISTINGS.featured), desc(LISTINGS.listedAt), slugC];
  }
}

function cursorCondition(
  sort: ListingSort,
  cursor: ListingCursor,
): SQL | undefined {
  const listedAt = new Date(cursor.t);

  switch (sort) {
    case "recommended": {
      const afterCursor = and(
        eq(LISTINGS.featured, cursor.f),
        or(
          lt(LISTINGS.listedAt, listedAt),
          and(
            eq(LISTINGS.listedAt, listedAt),
            gt(sql`${LISTINGS.slug} collate "C"`, cursor.s),
          ),
        ),
      );

      // `featured desc`: after a featured row, non-featured rows are next.
      return cursor.f
        ? or(afterCursor, eq(LISTINGS.featured, false))
        : afterCursor;
    }
    case "newest":
      return or(
        lt(LISTINGS.listedAt, listedAt),
        and(
          eq(LISTINGS.listedAt, listedAt),
          gt(sql`${LISTINGS.slug} collate "C"`, cursor.s),
        ),
      );
    case "price-asc":
      return or(
        gt(SUMMARY.minPriceVnd, cursor.p),
        and(
          eq(SUMMARY.minPriceVnd, cursor.p),
          gt(sql`${LISTINGS.slug} collate "C"`, cursor.s),
        ),
      );
    case "price-desc":
      return or(
        lt(SUMMARY.maxPriceVnd, cursor.x),
        and(
          eq(SUMMARY.maxPriceVnd, cursor.x),
          gt(sql`${LISTINGS.slug} collate "C"`, cursor.s),
        ),
      );
  }
}

function toLocalized(vi: string, en: string): { vi: string; en: string } {
  return { vi, en };
}

function imageFromRow(row: ImageRow, slug: string): ListingImage {
  return {
    url: resolveMediaUrl(
      { storageKey: row.storageKey, externalUrl: row.externalUrl },
      slug,
    ),
    alt: toLocalized(row.altVi, row.altEn),
    width: row.width,
    height: row.height,
    blurDataUrl: row.blurDataUrl,
  };
}

/**
 * The same source photo can be attached twice (imports and duplicated
 * listings both produce this). Collapse rows that resolve to the same URL so
 * galleries and carousels never advertise the same photo twice.
 */
function imagesFromRows(
  rows: readonly ImageRow[],
  slug: string,
): ListingImage[] {
  const seen = new Set<string>();
  const images: ListingImage[] = [];

  for (const row of rows) {
    const image = imageFromRow(row, slug);

    if (seen.has(image.url)) {
      continue;
    }

    seen.add(image.url);
    images.push(image);
  }

  return images;
}

function videoFromRow(row: VideoRow): ListingVideo {
  const title =
    row.titleVi || row.titleEn
      ? toLocalized(
          row.titleVi ?? row.titleEn ?? "",
          row.titleEn ?? row.titleVi ?? "",
        )
      : null;

  return {
    id: row.id,
    provider: row.provider as ListingVideo["provider"],
    url: resolveStoredMediaUrl(row.storageKey, "video"),
    posterUrl: resolveStoredMediaUrl(row.posterKey, "video poster"),
    title,
    durationSeconds: row.durationSeconds,
    width: row.width,
    height: row.height,
  };
}

function unitFromRow(
  row: UnitRow,
  images: readonly ImageRow[],
  slug: string,
): Unit {
  const description =
    row.descriptionVi || row.descriptionEn
      ? toLocalized(
          row.descriptionVi ?? row.descriptionEn ?? "",
          row.descriptionEn ?? row.descriptionVi ?? "",
        )
      : null;

  return {
    id: row.id,
    name: row.name,
    floor: row.floor,
    description,
    beds: row.beds,
    baths: row.baths,
    areaM2: row.areaM2,
    priceVnd: row.priceVnd,
    status: row.status as UnitStatus,
    ownerType: row.ownerType as UnitOwnerType,
    views: row.views as ViewId[],
    features: row.features as UnitFeature[],
    images: imagesFromRows(images, slug),
  };
}

function toListing(
  row: ListingRow,
  images: readonly ImageRow[],
  units: readonly UnitRow[],
  unitImages: ReadonlyMap<string, ImageRow[]>,
): Listing {
  const daysSincePosted = row.lastPostedAt
    ? Math.max(
        0,
        Math.floor((Date.now() - row.lastPostedAt.getTime()) / 86_400_000),
      )
    : null;
  const unavailableReports = row.validUnavailableReports;
  const base = {
    id: row.id,
    slug: row.slug,
    kind: row.kind as ListingKind,
    propertyType: row.propertyType as PropertyType,
    title: toLocalized(row.titleVi, row.titleEn),
    description: toLocalized(row.descriptionVi, row.descriptionEn),
    address: {
      street: row.street,
      ward: row.ward,
      district: row.districtId as DistrictId,
    },
    coords: { lat: row.lat, lng: row.lng },
    amenities: row.amenities as Amenity[],
    views: row.views as ViewId[],
    images: imagesFromRows(images, row.slug),
    listedAt: row.listedAt.toISOString().slice(0, 10),
    featured: row.featured,
    trust: {
      availabilityScore: row.availabilityScore,
      daysSincePosted,
      lastPostedAt: row.lastPostedAt?.toISOString() ?? null,
      fakeness: row.fakenessLevel as FakenessLevel,
      unavailableReports,
      unavailableWarning: unavailableReportLevel(
        unavailableReports,
      ) as UnavailableReportLevel,
      verified: row.reviewStatus === "verified_real",
    },
  };

  if (row.listingType === "building") {
    return {
      ...base,
      listingType: "building",
      units: units.map((unit) =>
        unitFromRow(unit, unitImages.get(unit.id) ?? [], row.slug),
      ),
      websiteUrl: row.websiteUrl ?? undefined,
    } satisfies BuildingListing;
  }

  if (row.priceVnd === null || row.areaM2 === null || row.beds === null) {
    throw new Error(`Single listing "${row.slug}" is missing numbers.`);
  }

  return {
    ...base,
    listingType: "single",
    priceVnd: row.priceVnd,
    areaM2: row.areaM2,
    beds: row.beds,
    baths: row.baths ?? 0,
  };
}

interface ListingChildren {
  /** Building/listing photos, never unit photos. */
  images: ImageRow[];
  units: UnitRow[];
  /** Unit photos keyed by unit id. */
  unitImages: Map<string, ImageRow[]>;
}

async function loadChildren(
  db: Database,
  rows: readonly ListingRow[],
): Promise<Map<string, ListingChildren>> {
  const result = new Map<string, ListingChildren>();

  if (rows.length === 0) {
    return result;
  }

  const ids = rows.map((row) => row.id);
  const [images, units] = await Promise.all([
    db
      .select()
      .from(schema.listingImages)
      .where(
        and(
          inArray(schema.listingImages.listingId, ids),
          eq(schema.listingImages.pending, false),
        ),
      )
      // The chosen cover leads the gallery/card, then the staff sort order.
      .orderBy(
        desc(schema.listingImages.isCover),
        asc(schema.listingImages.sortOrder),
      ),
    db
      .select()
      .from(schema.units)
      .where(inArray(schema.units.listingId, ids))
      .orderBy(asc(schema.units.sortOrder)),
  ]);

  for (const row of rows) {
    result.set(row.id, { images: [], units: [], unitImages: new Map() });
  }

  for (const image of images) {
    const child = result.get(image.listingId);

    if (!child) {
      continue;
    }

    if (image.unitId) {
      const unitImages = child.unitImages.get(image.unitId) ?? [];

      unitImages.push(image);
      child.unitImages.set(image.unitId, unitImages);
    } else {
      child.images.push(image);
    }
  }

  for (const unit of units) {
    result.get(unit.listingId)?.units.push(unit);
  }

  return result;
}

async function loadVideos(
  db: Database,
  listingIds: readonly string[],
): Promise<Map<string, ListingVideo[]>> {
  const result = new Map<string, ListingVideo[]>();

  if (listingIds.length === 0) {
    return result;
  }

  const rows = await db
    .select()
    .from(schema.listingVideos)
    .where(inArray(schema.listingVideos.listingId, [...listingIds]))
    .orderBy(asc(schema.listingVideos.sortOrder));

  for (const row of rows) {
    const videos = result.get(row.listingId) ?? [];

    videos.push(videoFromRow(row));
    result.set(row.listingId, videos);
  }

  return result;
}

async function hydrate(
  db: Database,
  rows: readonly ListingRow[],
  options: { includeVideos?: boolean } = {},
): Promise<Listing[]> {
  const [children, videos] = await Promise.all([
    loadChildren(db, rows),
    options.includeVideos
      ? loadVideos(
          db,
          rows.map((row) => row.id),
        )
      : Promise.resolve(null),
  ]);

  return rows.map((row) => {
    const child = children.get(row.id);
    const listing = toListing(
      row,
      child?.images ?? [],
      child?.units ?? [],
      child?.unitImages ?? new Map(),
    );

    // Cards and search never request videos; the detail gallery does.
    return options.includeVideos
      ? { ...listing, videos: videos?.get(row.id) ?? [] }
      : listing;
  });
}

interface SelectedRows {
  rows: ListingRow[];
  cursors: ListingCursor[];
}

async function selectListings(
  db: Database,
  filters: ListingFilters,
  options: PageOptions & { includeUnpublished?: boolean } = {},
): Promise<SelectedRows> {
  const conditions = buildConditions(filters, {
    includeUnpublished: options.includeUnpublished,
  });
  const cursor = decodeCursor(options.cursor ?? undefined);
  const cursorWhere = cursor
    ? cursorCondition(filters.sort ?? "recommended", cursor)
    : undefined;

  if (cursorWhere) {
    conditions.push(cursorWhere);
  }

  const limit = options.limit;
  const query = db
    .select({
      listing: LISTINGS,
      minPriceVnd: SUMMARY.minPriceVnd,
      maxPriceVnd: SUMMARY.maxPriceVnd,
    })
    .from(LISTINGS)
    .innerJoin(SUMMARY, eq(SUMMARY.id, LISTINGS.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(...sortOrder(filters.sort ?? "recommended"));

  const selected = limit ? await query.limit(limit) : await query;

  return {
    rows: selected.map((row) => row.listing),
    cursors: selected.map((row) => ({
      f: row.listing.featured,
      t: row.listing.listedAt.getTime(),
      p: row.minPriceVnd ?? 0,
      x: row.maxPriceVnd ?? 0,
      s: row.listing.slug,
    })),
  };
}

async function countListings(
  db: Database,
  filters: ListingFilters,
  includeUnpublished = false,
): Promise<number> {
  const conditions = buildConditions(filters, { includeUnpublished });
  const [row] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(LISTINGS)
    .innerJoin(SUMMARY, eq(SUMMARY.id, LISTINGS.id))
    .where(conditions.length ? and(...conditions) : undefined);

  return row?.value ?? 0;
}

export function createDbListingRepository(db: Database) {
  async function list(
    filters: ListingFilters = {},
    locale?: Locale,
  ): Promise<Listing[]> {
    // Search text contains both locales, so the SQL path has no locale input.
    void locale;

    const { rows } = await selectListings(db, filters);

    return hydrate(db, rows);
  }

  async function page(
    filters: ListingFilters = {},
    locale?: Locale,
    options: PageOptions = {},
  ): Promise<ListingPage> {
    void locale;

    const limit = options.limit ?? RESULTS_PAGE_SIZE;
    const { rows, cursors } = await selectListings(db, filters, {
      ...options,
      limit: limit + 1,
    });
    const hasMore = rows.length > limit;
    const visibleRows = hasMore ? rows.slice(0, limit) : rows;
    const visibleCursors = hasMore ? cursors.slice(0, limit) : cursors;
    const last = visibleCursors.at(-1);
    const total = await countListings(db, filters);

    return {
      listings: await hydrate(db, visibleRows),
      total,
      pageSize: limit,
      nextCursor: hasMore && last ? encodeCursor(last) : null,
    };
  }

  async function bySlug(slug: string): Promise<Listing | null> {
    const [row] = await db
      .select()
      .from(LISTINGS)
      .where(and(eq(LISTINGS.slug, slug), publicListingCondition()))
      .limit(1);

    if (!row) {
      return null;
    }

    const [listing] = await hydrate(db, [row], { includeVideos: true });

    return listing ?? null;
  }

  async function featured(limit: number): Promise<Listing[]> {
    if (limit <= 0) {
      return [];
    }

    const { rows } = await selectListings(db, { featured: true }, { limit });

    return hydrate(db, rows);
  }

  async function featuredOrNewest(limit: number): Promise<Listing[]> {
    if (limit <= 0) {
      return [];
    }

    // `recommended` orders featured rows first, then newest, which is exactly
    // the home-page mix. Keeping it in one query avoids fetching a pool of
    // rows just to filter and re-sort them in memory.
    const { rows } = await selectListings(db, {}, { limit });

    return hydrate(db, rows);
  }

  async function similar(listing: Listing, limit: number): Promise<Listing[]> {
    if (limit <= 0) {
      return [];
    }

    const { minPriceVnd, maxPriceVnd } = getListingSummary(listing);
    const midpoint = (minPriceVnd + maxPriceVnd) / 2;

    // Mirrors `rankSimilarListings` in SQL: shared district, then property
    // type, then featured, then the smallest relative price gap. Only the top
    // rows are hydrated, so a larger catalogue no longer loads every
    // same-kind listing (and all of their images/units) to rank them.
    const score = sql<number>`(
      case when ${LISTINGS.districtId} = ${listing.address.district} then 4 else 0 end +
      case when ${LISTINGS.propertyType} = ${listing.propertyType} then 2 else 0 end +
      case when ${LISTINGS.featured} then 1 else 0 end
    )`;
    const candidateMidpoint = sql<number>`((
      ${SUMMARY.minPriceVnd}::double precision +
      ${SUMMARY.maxPriceVnd}::double precision
    ) / 2)`;
    const priceDistance =
      midpoint > 0
        ? sql<number>`abs(
            ${candidateMidpoint} - ${midpoint}::double precision
          ) / ${midpoint}::double precision`
        : sql<number>`0`;

    const rows = await db
      .select({ listing: LISTINGS })
      .from(LISTINGS)
      .innerJoin(SUMMARY, eq(SUMMARY.id, LISTINGS.id))
      .where(
        and(
          publicListingCondition(),
          eq(LISTINGS.kind, listing.kind),
          ne(LISTINGS.slug, listing.slug),
        ),
      )
      .orderBy(
        desc(score),
        asc(priceDistance),
        asc(sql`${LISTINGS.slug} collate "C"`),
      )
      .limit(limit);

    return hydrate(
      db,
      rows.map((row) => row.listing),
    );
  }

  async function districts(): Promise<District[]> {
    const rows = await db
      .select()
      .from(schema.districts)
      .orderBy(asc(schema.districts.sortOrder), asc(schema.districts.id));

    return rows.map((row) => ({
      id: row.id as DistrictId,
      name: row.name,
      coords: { lat: row.lat, lng: row.lng },
      wards: getDistrict(row.id as DistrictId)?.wards ?? [],
    }));
  }

  async function maxPrice(kind: ListingKind): Promise<number> {
    const [row] = await db
      .select({
        value: sql<number>`max(${SUMMARY.maxPriceVnd})::double precision`,
      })
      .from(SUMMARY)
      .innerJoin(LISTINGS, eq(LISTINGS.id, SUMMARY.id))
      .where(and(eq(SUMMARY.kind, kind), publicListingCondition()));

    return row?.value ?? 0;
  }

  async function publishedSlugs(): Promise<string[]> {
    const rows = await db
      .select({ slug: LISTINGS.slug })
      .from(LISTINGS)
      .where(publicListingCondition())
      .orderBy(asc(sql`${LISTINGS.slug} collate "C"`));

    return rows.map((row) => row.slug);
  }

  async function publishedUnitPaths(): Promise<
    { slug: string; unitId: string }[]
  > {
    return db
      .select({ slug: LISTINGS.slug, unitId: schema.units.id })
      .from(LISTINGS)
      .innerJoin(schema.units, eq(schema.units.listingId, LISTINGS.id))
      .where(
        and(publicListingCondition(), eq(LISTINGS.listingType, "building")),
      )
      .orderBy(
        asc(sql`${LISTINGS.slug} collate "C"`),
        asc(schema.units.sortOrder),
      );
  }

  /** Non-public state for an otherwise-known slug; powers the unavailability page. */
  async function hiddenBySlug(slug: string): Promise<{
    slug: string;
    titleVi: string;
    titleEn: string;
    kind: ListingKind;
    districtId: DistrictId;
    status: string;
    reviewStatus: string;
    suppressedUntil: Date | null;
    mergedIntoSlug: string | null;
  } | null> {
    const [row] = await db
      .select()
      .from(LISTINGS)
      .where(eq(LISTINGS.slug, slug))
      .limit(1);

    if (!row) return null;

    if (
      isListingPubliclyVisible({
        status: row.status,
        reviewStatus: row.reviewStatus,
        mergedIntoId: row.mergedIntoId,
        suppressedUntil: row.suppressedUntil,
        lastPostedAt: row.lastPostedAt,
      })
    ) {
      return null;
    }

    let mergedIntoSlug: string | null = null;
    if (row.mergedIntoId) {
      const [survivor] = await db
        .select({ slug: LISTINGS.slug })
        .from(LISTINGS)
        .where(eq(LISTINGS.id, row.mergedIntoId))
        .limit(1);
      mergedIntoSlug = survivor?.slug ?? null;
    }

    return {
      slug: row.slug,
      titleVi: row.titleVi,
      titleEn: row.titleEn,
      kind: row.kind as ListingKind,
      districtId: row.districtId as DistrictId,
      status: row.status,
      reviewStatus: row.reviewStatus,
      suppressedUntil: row.suppressedUntil,
      mergedIntoSlug,
    };
  }

  /** Visible same-kind/same-district listings for an unavailable page. */
  async function similarToHidden(
    slug: string,
    limit: number,
  ): Promise<Listing[]> {
    if (limit <= 0) return [];

    const [row] = await db
      .select({ kind: LISTINGS.kind, districtId: LISTINGS.districtId })
      .from(LISTINGS)
      .where(eq(LISTINGS.slug, slug))
      .limit(1);

    if (!row) return [];

    const { rows } = await selectListings(
      db,
      {
        kind: row.kind as ListingKind,
        district: row.districtId as DistrictId,
      },
      { limit },
    );

    return hydrate(db, rows);
  }

  return {
    getListings: list,
    getListingsPage: page,
    getListingBySlug: bySlug,
    getHiddenListingBySlug: hiddenBySlug,
    getSimilarToHidden: similarToHidden,
    getFeaturedListings: featured,
    getFeaturedOrNewestListings: featuredOrNewest,
    getSimilarListings: similar,
    getDistricts: districts,
    getMaxPrice: maxPrice,
    getPublishedListingSlugs: publishedSlugs,
    getPublishedUnitPaths: publishedUnitPaths,
  };
}

export type DbListingRepository = ReturnType<typeof createDbListingRepository>;
