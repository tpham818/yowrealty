import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgMaterializedView,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Postgres schema for listings (YOW-0013).
 *
 * Prices are integer VND. Free text is stored in adjacent `_vi` / `_en`
 * columns rather than JSONB because every read is column-scoped and the seed
 * can be a plain insert.
 *
 * `listing_summary` is a materialized view: the results page filters and sorts
 * on its aggregate columns, and Postgres cannot index a plain view. Writes
 * refresh it through `refreshListingSummary` before revalidating the cache.
 */

export const districts = pgTable("districts", {
  id: text("id").primaryKey(),
  nameVi: text("name_vi").notNull(),
  nameEn: text("name_en").notNull(),
  lat: numeric("lat", { precision: 9, scale: 6, mode: "number" }).notNull(),
  lng: numeric("lng", { precision: 9, scale: 6, mode: "number" }).notNull(),
  /** Display order used by filter menus; stable across reads. */
  sortOrder: smallint("sort_order").notNull().default(0),
});

export const listings = pgTable(
  "listings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    kind: text("kind").notNull(),
    listingType: text("listing_type").notNull(),
    propertyType: text("property_type").notNull(),
    districtId: text("district_id")
      .notNull()
      .references(() => districts.id),
    titleVi: text("title_vi").notNull(),
    titleEn: text("title_en").notNull(),
    descriptionVi: text("description_vi").notNull(),
    descriptionEn: text("description_en").notNull(),
    streetVi: text("street_vi").notNull(),
    streetEn: text("street_en").notNull(),
    wardVi: text("ward_vi").notNull(),
    wardEn: text("ward_en").notNull(),
    lat: numeric("lat", { precision: 9, scale: 6, mode: "number" }).notNull(),
    lng: numeric("lng", { precision: 9, scale: 6, mode: "number" }).notNull(),
    listedAt: timestamp("listed_at", { withTimezone: true }).notNull(),
    featured: boolean("featured").notNull().default(false),
    status: text("status").notNull().default("draft"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    version: integer("version").notNull().default(1),
    priceVnd: bigint("price_vnd", { mode: "number" }),
    areaM2: numeric("area_m2", { precision: 8, scale: 2, mode: "number" }),
    beds: smallint("beds"),
    baths: numeric("baths", { precision: 3, scale: 1, mode: "number" }),
    unitsAvailable: integer("units_available"),
    websiteUrl: text("website_url"),
    amenities: text("amenities")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    views: text("views")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /**
     * Lowercase, diacritic-free search text for the whole listing, including
     * the taxonomy vocabulary. Stored rather than generated because the
     * amenity/view/property-type labels live in `src/lib/data/taxonomy.ts`;
     * write paths (seed and the dashboard) fill it with
     * `buildListingSearchText`. The trigger turns it into `search_vector`.
     */
    searchText: text("search_text").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("listings_kind_check", sql`${table.kind} in ('sale', 'rent')`),
    check(
      "listings_listing_type_check",
      sql`${table.listingType} in ('single', 'building')`,
    ),
    check(
      "listings_property_type_check",
      sql`${table.propertyType} in ('house', 'townhouse', 'villa', 'apartment', 'shophouse', 'land')`,
    ),
    check(
      "listings_status_check",
      sql`${table.status} in ('draft', 'published', 'archived')`,
    ),
    check(
      "single_has_numbers",
      sql`${table.listingType} <> 'single' or (${table.priceVnd} is not null and ${table.areaM2} is not null)`,
    ),
    check(
      "published_has_date",
      sql`${table.status} <> 'published' or ${table.publishedAt} is not null`,
    ),
    index("listings_status_kind_listed_at_idx").on(
      table.status,
      table.kind,
      table.listedAt.desc(),
    ),
    index("listings_district_id_idx").on(table.districtId),
    index("listings_amenities_idx").using("gin", table.amenities),
    index("listings_views_idx").using("gin", table.views),
  ],
);

export const floorPlans = pgTable(
  "floor_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    nameVi: text("name_vi").notNull(),
    nameEn: text("name_en").notNull(),
    beds: smallint("beds").notNull(),
    baths: numeric("baths", {
      precision: 3,
      scale: 1,
      mode: "number",
    }).notNull(),
    areaM2: numeric("area_m2", {
      precision: 8,
      scale: 2,
      mode: "number",
    }).notNull(),
    priceVnd: bigint("price_vnd", { mode: "number" }).notNull(),
    available: integer("available").notNull(),
    sortOrder: smallint("sort_order").notNull().default(0),
  },
  (table) => [
    check("floor_plans_available_check", sql`${table.available} >= 0`),
    index("floor_plans_listing_id_idx").on(table.listingId),
  ],
);

export const listingImages = pgTable(
  "listing_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    /** Public derivative key in the R2 `yow-public` bucket. */
    storageKey: text("storage_key"),
    /** Private original key in the R2 `yow-originals` bucket. */
    originalKey: text("original_key"),
    /** Temporary Unsplash URL while listing content is mock. */
    externalUrl: text("external_url"),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    blurDataUrl: text("blur_data_url").notNull(),
    altVi: text("alt_vi").notNull(),
    altEn: text("alt_en").notNull(),
    sortOrder: smallint("sort_order").notNull().default(0),
    isCover: boolean("is_cover").notNull().default(false),
  },
  (table) => [
    check(
      "image_has_source",
      sql`(${table.storageKey} is null) <> (${table.externalUrl} is null)`,
    ),
    index("listing_images_listing_id_idx").on(table.listingId),
    uniqueIndex("listing_images_listing_sort_order_idx").on(
      table.listingId,
      table.sortOrder,
    ),
  ],
);

/**
 * Append-only audit trail for dashboard writes (YOW-0015).
 *
 * The auth model is one shared password, so there is deliberately no actor
 * column: each row records the action and the field-level before/after. Rows
 * are retained for 12 months and pruned by a manual job; the app never updates
 * or deletes them. `listing_id` is nullable so archiving/hard-deleting a
 * listing keeps its history (`on delete set null`).
 */
export const listingAuditLog = pgTable(
  "listing_audit_log",
  {
    id: bigint("id", { mode: "number" })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    listingId: uuid("listing_id").references(() => listings.id, {
      onDelete: "set null",
    }),
    /** create | update | publish | unpublish | archive | duplicate | image_add | ... */
    action: text("action").notNull(),
    changes: jsonb("changes")
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("listing_audit_log_created_at_idx").on(table.createdAt.desc()),
    index("listing_audit_log_listing_id_idx").on(table.listingId),
  ],
);

/**
 * One row per uploaded photo. The row is created at presign time and moved
 * through `queued → processing → ready | failed` by the Node.js processing
 * route; only a `ready` job produces a `listing_images` row, so a failed upload
 * can never publish a broken image.
 */
export const mediaJobs = pgTable(
  "media_jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    originalKey: text("original_key").notNull(),
    status: text("status").notNull().default("queued"),
    error: text("error"),
    attempts: smallint("attempts").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "media_jobs_status_check",
      sql`${table.status} in ('queued', 'processing', 'ready', 'failed')`,
    ),
    index("media_jobs_listing_id_idx").on(table.listingId),
    index("media_jobs_status_idx").on(table.status),
  ],
);

/**
 * Aggregate price/area/bed/bath ranges used by filters, sorting, cards and map
 * pills. Materialized so the price and status indexes are usable.
 */
export const listingSummary = pgMaterializedView("listing_summary", {
  id: uuid("id").notNull(),
  slug: text("slug").notNull(),
  kind: text("kind").notNull(),
  status: text("status").notNull(),
  featured: boolean("featured").notNull(),
  listedAt: timestamp("listed_at", { withTimezone: true }).notNull(),
  minPriceVnd: bigint("min_price_vnd", { mode: "number" }),
  maxPriceVnd: bigint("max_price_vnd", { mode: "number" }),
  minAreaM2: numeric("min_area_m2", {
    precision: 8,
    scale: 2,
    mode: "number",
  }),
  maxAreaM2: numeric("max_area_m2", {
    precision: 8,
    scale: 2,
    mode: "number",
  }),
  maxBeds: smallint("max_beds"),
  maxBaths: numeric("max_baths", {
    precision: 3,
    scale: 1,
    mode: "number",
  }),
  unitsAvailable: integer("units_available"),
}).existing();
