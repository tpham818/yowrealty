import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  lt,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

import type { Locale } from "@/i18n/routing";
import * as schema from "@/lib/db/schema";
import { normalizeSearchText } from "@/lib/filters/text";
import { resolveMediaUrl } from "@/lib/media/url";
import type {
  Amenity,
  BuildingListing,
  District,
  DistrictId,
  FloorPlan,
  Listing,
  ListingFilters,
  ListingImage,
  ListingKind,
  ListingSort,
  PropertyType,
  ViewId,
} from "@/types/listing";

import {
  decodeCursor,
  encodeCursor,
  RESULTS_PAGE_SIZE,
  type ListingCursor,
  type ListingPage,
} from "./pagination";
import { compareSlugs } from "./slug";
import { rankSimilarListings } from "./similar";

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
type FloorPlanRow = typeof schema.floorPlans.$inferSelect;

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
    conditions.push(eq(LISTINGS.status, "published"));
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

function planFromRow(row: FloorPlanRow): FloorPlan {
  return {
    id: row.id,
    name: toLocalized(row.nameVi, row.nameEn),
    beds: row.beds,
    baths: row.baths,
    areaM2: row.areaM2,
    priceVnd: row.priceVnd,
    available: row.available,
  };
}

function toListing(
  row: ListingRow,
  images: readonly ImageRow[],
  floorPlans: readonly FloorPlanRow[],
): Listing {
  const base = {
    id: row.id,
    slug: row.slug,
    kind: row.kind as ListingKind,
    propertyType: row.propertyType as PropertyType,
    title: toLocalized(row.titleVi, row.titleEn),
    description: toLocalized(row.descriptionVi, row.descriptionEn),
    address: {
      street: toLocalized(row.streetVi, row.streetEn),
      ward: toLocalized(row.wardVi, row.wardEn),
      district: row.districtId as DistrictId,
    },
    coords: { lat: row.lat, lng: row.lng },
    amenities: row.amenities as Amenity[],
    views: row.views as ViewId[],
    images: images.map((image) => imageFromRow(image, row.slug)),
    listedAt: row.listedAt.toISOString().slice(0, 10),
    featured: row.featured,
  };

  if (row.listingType === "building") {
    const plans = floorPlans.map(planFromRow);
    const unitsAvailable =
      row.unitsAvailable ??
      plans.reduce((total, plan) => total + plan.available, 0);

    return {
      ...base,
      listingType: "building",
      unitsAvailable,
      floorPlans: plans,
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

async function loadChildren(
  db: Database,
  rows: readonly ListingRow[],
): Promise<Map<string, { images: ImageRow[]; plans: FloorPlanRow[] }>> {
  const result = new Map<
    string,
    { images: ImageRow[]; plans: FloorPlanRow[] }
  >();

  if (rows.length === 0) {
    return result;
  }

  const ids = rows.map((row) => row.id);
  const [images, plans] = await Promise.all([
    db
      .select()
      .from(schema.listingImages)
      .where(inArray(schema.listingImages.listingId, ids))
      // The chosen cover leads the gallery/card, then the staff sort order.
      .orderBy(
        desc(schema.listingImages.isCover),
        asc(schema.listingImages.sortOrder),
      ),
    db
      .select()
      .from(schema.floorPlans)
      .where(inArray(schema.floorPlans.listingId, ids))
      .orderBy(asc(schema.floorPlans.sortOrder)),
  ]);

  for (const row of rows) {
    result.set(row.id, { images: [], plans: [] });
  }

  for (const image of images) {
    result.get(image.listingId)?.images.push(image);
  }

  for (const plan of plans) {
    result.get(plan.listingId)?.plans.push(plan);
  }

  return result;
}

async function hydrate(
  db: Database,
  rows: readonly ListingRow[],
): Promise<Listing[]> {
  const children = await loadChildren(db, rows);

  return rows.map((row) => {
    const child = children.get(row.id);

    return toListing(row, child?.images ?? [], child?.plans ?? []);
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
      .where(and(eq(LISTINGS.slug, slug), eq(LISTINGS.status, "published")))
      .limit(1);

    if (!row) {
      return null;
    }

    const [listing] = await hydrate(db, [row]);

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

    const featuredListings = await featured(limit);

    if (featuredListings.length >= limit) {
      return featuredListings;
    }

    const featuredIds = new Set(featuredListings.map((listing) => listing.id));
    const { rows } = await selectListings(
      db,
      {},
      { limit: Math.max(limit * 3, limit + featuredIds.size) },
    );
    const newest = rows
      .filter((row) => !featuredIds.has(row.id))
      .sort(
        (a, b) =>
          b.listedAt.getTime() - a.listedAt.getTime() ||
          compareSlugs(a.slug, b.slug),
      )
      .slice(0, limit - featuredListings.length);

    return [...featuredListings, ...(await hydrate(db, newest))];
  }

  async function similar(listing: Listing, limit: number): Promise<Listing[]> {
    if (limit <= 0) {
      return [];
    }

    const { rows } = await selectListings(db, { kind: listing.kind });
    const candidates = await hydrate(db, rows);

    return rankSimilarListings(listing, candidates, limit);
  }

  async function districts(): Promise<District[]> {
    const rows = await db
      .select()
      .from(schema.districts)
      .orderBy(asc(schema.districts.sortOrder), asc(schema.districts.id));

    return rows.map((row) => ({
      id: row.id as DistrictId,
      name: { vi: row.nameVi, en: row.nameEn },
      coords: { lat: row.lat, lng: row.lng },
    }));
  }

  async function maxPrice(kind: ListingKind): Promise<number> {
    const [row] = await db
      .select({
        value: sql<number>`max(${SUMMARY.maxPriceVnd})::double precision`,
      })
      .from(SUMMARY)
      .where(and(eq(SUMMARY.kind, kind), eq(SUMMARY.status, "published")));

    return row?.value ?? 0;
  }

  async function publishedSlugs(): Promise<string[]> {
    const rows = await db
      .select({ slug: LISTINGS.slug })
      .from(LISTINGS)
      .where(eq(LISTINGS.status, "published"))
      .orderBy(asc(sql`${LISTINGS.slug} collate "C"`));

    return rows.map((row) => row.slug);
  }

  return {
    getListings: list,
    getListingsPage: page,
    getListingBySlug: bySlug,
    getFeaturedListings: featured,
    getFeaturedOrNewestListings: featuredOrNewest,
    getSimilarListings: similar,
    getDistricts: districts,
    getMaxPrice: maxPrice,
    getPublishedListingSlugs: publishedSlugs,
  };
}

export type DbListingRepository = ReturnType<typeof createDbListingRepository>;
