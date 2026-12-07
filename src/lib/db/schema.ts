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
  type AnyPgColumn,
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
  /** Vietnamese proper noun, displayed unchanged on both locales. */
  name: text("name").notNull(),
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
    /** Vietnamese street line; not translated for the English site. */
    street: text("street").notNull(),
    /** Vietnamese ward name from the static district ward list. */
    ward: text("ward").notNull(),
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
    websiteUrl: text("website_url"),
    /** Original post URL for scraped listings; admin/provenance only. */
    sourceUrl: text("source_url"),
    /** First source post observed for this property (YOW-0026). */
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true }),
    /** Latest source post across all posters (YOW-0025 freshness). */
    lastPostedAt: timestamp("last_posted_at", { withTimezone: true }),
    /** Expected days on market (E) at the last post; drives availability. */
    expectedListedDays: numeric("expected_listed_days", {
      precision: 6,
      scale: 1,
      mode: "number",
    }),
    /** Admin override for E; null means use the computed district default. */
    expectedListedOverrideDays: numeric("expected_listed_override_days", {
      precision: 6,
      scale: 1,
      mode: "number",
    }),
    /** Per-listing slow-mover multiplier, clamped to 1–5. */
    listingMultiplier: numeric("listing_multiplier", {
      precision: 4,
      scale: 2,
      mode: "number",
    })
      .notNull()
      .default(1),
    /** 0.050–1.000, stored so cached pages never read a request-time clock. */
    availabilityScore: numeric("availability_score", {
      precision: 4,
      scale: 3,
      mode: "number",
    })
      .notNull()
      .default(1),
    /** unreviewed | verified_real | confirmed_fake (YOW-0025). */
    reviewStatus: text("review_status").notNull().default("unreviewed"),
    /** Set by "verify real"; only an admin clearing the review unlocks it. */
    reportsLocked: boolean("reports_locked").notNull().default(false),
    /** Admin-confirmed unavailable suppression window. */
    suppressedUntil: timestamp("suppressed_until", { withTimezone: true }),
    /** unavailable | duplicate | confirmed_fake | … */
    suppressedReason: text("suppressed_reason"),
    availabilityCheckedAt: timestamp("availability_checked_at", {
      withTimezone: true,
    }),
    /** Set by "confirm available"; suppresses re-queueing until this time. */
    availabilitySnoozedUntil: timestamp("availability_snoozed_until", {
      withTimezone: true,
    }),
    /** Lowest post price, for display/sorting without a join. */
    minPriceVnd: bigint("min_price_vnd", { mode: "number" }),
    /** Set when an admin merges this listing into a survivor. */
    mergedIntoId: uuid("merged_into_id").references(
      (): AnyPgColumn => listings.id,
      { onDelete: "set null" },
    ),
    /** Stored fakeness meter output for cached public reads. */
    fakenessLevel: text("fakeness_level").notNull().default("green"),
    validFakeReports: integer("valid_fake_reports").notNull().default(0),
    validUnavailableReports: integer("valid_unavailable_reports")
      .notNull()
      .default(0),
    /**
     * Scraper review worklist state, separate from YOW-0025 reviewStatus.
     * Manual listings default to `reviewed`; the scraper sets `pending`
     * explicitly when it auto-publishes.
     */
    importReviewStatus: text("import_review_status")
      .notNull()
      .default("reviewed"),
    needsLocationReview: boolean("needs_location_review")
      .notNull()
      .default(false),
    locationConfidence: text("location_confidence").notNull().default("high"),
    outsideArea: boolean("outside_area").notNull().default(false),
    extractionConfidence: numeric("extraction_confidence", {
      precision: 3,
      scale: 2,
      mode: "number",
    }),
    autoPublished: boolean("auto_published").notNull().default(false),
    translationProvider: text("translation_provider"),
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
    check("listings_slug_length_check", sql`char_length(${table.slug}) <= 80`),
    check(
      "listings_slug_format_check",
      sql`${table.slug} ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'`,
    ),
    check(
      "single_has_numbers",
      sql`${table.listingType} <> 'single' or (${table.priceVnd} is not null and ${table.areaM2} is not null)`,
    ),
    check(
      "published_has_date",
      sql`${table.status} <> 'published' or ${table.publishedAt} is not null`,
    ),
    check(
      "listings_import_review_status_check",
      sql`${table.importReviewStatus} in ('pending', 'reviewed')`,
    ),
    check(
      "listings_location_confidence_check",
      sql`${table.locationConfidence} in ('high', 'low', 'unknown')`,
    ),
    check(
      "listings_review_status_check",
      sql`${table.reviewStatus} in ('unreviewed', 'verified_real', 'confirmed_fake')`,
    ),
    check(
      "listings_fakeness_level_check",
      sql`${table.fakenessLevel} in ('green', 'orange', 'dark_orange', 'red')`,
    ),
    check(
      "listings_availability_score_check",
      sql`${table.availabilityScore} >= 0.05 and ${table.availabilityScore} <= 1`,
    ),
    check(
      "listings_listing_multiplier_check",
      sql`${table.listingMultiplier} >= 1 and ${table.listingMultiplier} <= 5`,
    ),
    index("listings_import_review_idx").on(
      table.importReviewStatus,
      table.needsLocationReview,
      table.createdAt.desc(),
    ),
    index("listings_last_posted_at_idx").on(table.lastPostedAt.desc()),
    index("listings_public_trust_idx").on(
      table.status,
      table.reviewStatus,
      table.suppressedUntil,
      table.mergedIntoId,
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

/**
 * Facebook/Zalo identity that posted a source post (YOW-0026).
 *
 * Admin-only. Public pages never read this table; YOW-0025 uses `is_fake` to
 * drive the listing-level fakeness meter, and the review queue shows the
 * poster to admins.
 */
export const posters = pgTable(
  "posters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    source: text("source").notNull(),
    externalId: text("external_id").notNull(),
    displayName: text("display_name").notNull(),
    profileUrl: text("profile_url"),
    /**
     * Boolean, no decay (YOW-0025). Set by an admin after reviewing the
     * poster's listings; a single listing with a non-fake poster is not
     * tainted by another poster's flag.
     */
    isFake: boolean("is_fake").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("posters_source_external_id_idx").on(
      table.source,
      table.externalId,
    ),
  ],
);

/**
 * One source post, including every repost of an existing property (YOW-0026).
 *
 * Posts are recorded even when they dedupe to an existing listing, because
 * YOW-0025 derives freshness from `max(posted_at)` and poster relationships
 * from the full set of posts. A post may exist before its listing is created
 * (`listing_id` null) and survives listing deletion (`on delete set null`).
 */
export const listingPosts = pgTable(
  "listing_posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id").references(() => listings.id, {
      onDelete: "set null",
    }),
    posterId: uuid("poster_id").references(() => posters.id, {
      onDelete: "set null",
    }),
    source: text("source").notNull(),
    sourceGroupId: text("source_group_id").notNull(),
    externalPostId: text("external_post_id").notNull(),
    sourceUrl: text("source_url"),
    postedAt: timestamp("posted_at", { withTimezone: true }).notNull(),
    rawText: text("raw_text").notNull(),
    /** Fetched post data, minus the raw HTML. Never rendered publicly. */
    rawPayload: jsonb("raw_payload")
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    /** Normalized fields plus per-field confidence. */
    extracted: jsonb("extracted")
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    language: text("language"),
    kind: text("kind"),
    priceVnd: bigint("price_vnd", { mode: "number" }),
    areaM2: numeric("area_m2", { precision: 8, scale: 2, mode: "number" }),
    beds: smallint("beds"),
    baths: numeric("baths", { precision: 3, scale: 1, mode: "number" }),
    districtId: text("district_id").references(() => districts.id),
    ward: text("ward"),
    street: text("street"),
    normalizedStreet: text("normalized_street"),
    lat: numeric("lat", { precision: 9, scale: 6, mode: "number" }),
    lng: numeric("lng", { precision: 9, scale: 6, mode: "number" }),
    locationConfidence: text("location_confidence")
      .notNull()
      .default("unknown"),
    imageHashes: text("image_hashes")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    imageKeys: text("image_keys")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** new | linked | published | draft | reviewed | error */
    status: text("status").notNull().default("new"),
    duplicateOfListingId: uuid("duplicate_of_listing_id").references(
      () => listings.id,
      { onDelete: "set null" },
    ),
    duplicateScore: numeric("duplicate_score", {
      precision: 4,
      scale: 3,
      mode: "number",
    }),
    duplicateReasons: jsonb("duplicate_reasons")
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    extractionConfidence: numeric("extraction_confidence", {
      precision: 3,
      scale: 2,
      mode: "number",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("listing_posts_source_external_post_id_idx").on(
      table.source,
      table.externalPostId,
    ),
    index("listing_posts_listing_id_posted_at_idx").on(
      table.listingId,
      table.postedAt.desc(),
    ),
    index("listing_posts_poster_id_idx").on(table.posterId),
    index("listing_posts_posted_at_idx").on(table.postedAt.desc()),
    index("listing_posts_status_idx").on(table.status),
    check(
      "listing_posts_kind_check",
      sql`${table.kind} is null or ${table.kind} in ('rent', 'sale', 'unknown')`,
    ),
    check(
      "listing_posts_location_confidence_check",
      sql`${table.locationConfidence} in ('high', 'low', 'unknown')`,
    ),
    check(
      "listing_posts_status_check",
      sql`${table.status} in ('new', 'linked', 'published', 'draft', 'reviewed', 'error')`,
    ),
  ],
);

/**
 * A verified reporter identity (YOW-0025 prerequisite).
 *
 * The public site has no general user accounts. Reports require an email magic
 * link, which creates one row here the first time a link is verified.
 */
export const reporters = pgTable("reporters", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Stored lowercased; the magic link verifies ownership. */
  email: text("email").notNull().unique(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * One verified user's report against a canonical listing (YOW-0025).
 *
 * Uniqueness is per listing, reporter and category so a user cannot inflate a
 * meter by repeatedly reporting the same problem. There are deliberately no
 * anonymous reports.
 */
export const listingReports = pgTable(
  "listing_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    reporterId: uuid("reporter_id")
      .notNull()
      .references(() => reporters.id, { onDelete: "cascade" }),
    category: text("category").notNull(),
    status: text("status").notNull().default("valid"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "listing_reports_category_check",
      sql`${table.category} in ('fake', 'unavailable', 'wrong_info', 'duplicate')`,
    ),
    check(
      "listing_reports_status_check",
      sql`${table.status} in ('valid', 'invalid')`,
    ),
    uniqueIndex("listing_reports_listing_reporter_category_idx").on(
      table.listingId,
      table.reporterId,
      table.category,
    ),
    index("listing_reports_listing_category_idx").on(
      table.listingId,
      table.category,
    ),
    index("listing_reports_created_at_idx").on(table.createdAt.desc()),
  ],
);

/**
 * Append-only moderation history (YOW-0025). `target_id` is polymorphic
 * (`listing` or `poster`) and intentionally has no FK.
 */
export const moderationActions = pgTable(
  "moderation_actions",
  {
    id: bigint("id", { mode: "number" })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    targetType: text("target_type").notNull(),
    targetId: uuid("target_id").notNull(),
    action: text("action").notNull(),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "moderation_actions_target_type_check",
      sql`${table.targetType} in ('listing', 'poster')`,
    ),
    index("moderation_actions_created_at_idx").on(table.createdAt.desc()),
    index("moderation_actions_target_idx").on(table.targetType, table.targetId),
  ],
);

/**
 * Ambiguous duplicate pair awaiting admin review (YOW-0025).
 *
 * Strong image + same/near street pairs auto-merge instead; these rows are the
 * weaker combinations that must never be merged mechanically.
 */
export const duplicateCandidates = pgTable(
  "duplicate_candidates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingAId: uuid("listing_a_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    listingBId: uuid("listing_b_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    imageSimilarity: numeric("image_similarity", {
      precision: 4,
      scale: 3,
      mode: "number",
    }),
    streetDistanceM: numeric("street_distance_m", {
      precision: 8,
      scale: 1,
      mode: "number",
    }),
    status: text("status").notNull().default("pending"),
    reasons: jsonb("reasons")
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  },
  (table) => [
    check(
      "duplicate_candidates_status_check",
      sql`${table.status} in ('pending', 'merged', 'rejected')`,
    ),
    index("duplicate_candidates_status_idx").on(
      table.status,
      table.createdAt.desc(),
    ),
    index("duplicate_candidates_listing_a_idx").on(table.listingAId),
    index("duplicate_candidates_listing_b_idx").on(table.listingBId),
  ],
);

/**
 * Completed-spell medians for the availability formula (YOW-0025).
 *
 * `scope` is a district id or `__city__` for the fallback. One row per season.
 */
export const districtListingStats = pgTable(
  "district_listing_stats",
  {
    scope: text("scope").notNull(),
    season: text("season").notNull(),
    medianDays: numeric("median_days", {
      precision: 6,
      scale: 1,
      mode: "number",
    }).notNull(),
    sampleSize: integer("sample_size").notNull(),
    computedAt: timestamp("computed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "district_listing_stats_season_check",
      sql`${table.season} in ('high', 'low')`,
    ),
    uniqueIndex("district_listing_stats_scope_season_idx").on(
      table.scope,
      table.season,
    ),
  ],
);

/**
 * One row per scraper run (YOW-0026). Drives the admin health view and makes a
 * silent login-wall/checkpoint failure visible.
 */ export const scrapeRuns = pgTable(
  "scrape_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sourceGroupId: text("source_group_id").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    /** running | success | partial | login_required | checkpoint | error */
    status: text("status").notNull().default("running"),
    postsFetched: integer("posts_fetched").notNull().default(0),
    postsNew: integer("posts_new").notNull().default(0),
    offers: integer("offers").notNull().default(0),
    ignored: integer("ignored").notNull().default(0),
    published: integer("published").notNull().default(0),
    drafted: integer("drafted").notNull().default(0),
    errors: integer("errors").notNull().default(0),
    errorMessage: text("error_message"),
    cursorBefore: text("cursor_before"),
    cursorAfter: text("cursor_after"),
  },
  (table) => [
    check(
      "scrape_runs_status_check",
      sql`${table.status} in ('running', 'success', 'partial', 'login_required', 'checkpoint', 'error')`,
    ),
    index("scrape_runs_started_at_idx").on(table.startedAt.desc()),
    index("scrape_runs_status_idx").on(table.status),
  ],
);

/**
 * One row per physical unit in a building. Availability is derived from
 * `status`; there is no separate "units available" counter to drift.
 *
 * `name` is the public identifier (usually the room number) and `floor` drives
 * the grouped unit tables. Both are required so a unit is always identifiable
 * and navigable, even in a large building.
 */
export const units = pgTable(
  "units",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    /** Staff-facing identifier; usually the room number, but can be a label. */
    name: text("name").notNull(),
    floor: smallint("floor").notNull(),
    /** Unit-specific copy; falls back to the building description when blank. */
    descriptionVi: text("description_vi"),
    descriptionEn: text("description_en"),
    beds: smallint("beds").notNull().default(0),
    baths: numeric("baths", {
      precision: 3,
      scale: 1,
      mode: "number",
    })
      .notNull()
      .default(0),
    areaM2: numeric("area_m2", {
      precision: 8,
      scale: 2,
      mode: "number",
    }).notNull(),
    priceVnd: bigint("price_vnd", { mode: "number" }).notNull(),
    status: text("status").notNull().default("available"),
    ownerType: text("owner_type").notNull().default("developer"),
    /** Unit-specific subset of the building's views. */
    views: text("views")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** Unit-only features: balcony, windows, western bathroom. */
    features: text("features")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    sortOrder: smallint("sort_order").notNull().default(0),
  },
  (table) => [
    check(
      "units_status_check",
      sql`${table.status} in ('available', 'reserved', 'sold', 'rented', 'off_market')`,
    ),
    check(
      "units_owner_type_check",
      sql`${table.ownerType} in ('developer', 'individual')`,
    ),
    check("units_floor_check", sql`${table.floor} >= 0`),
    check("units_area_check", sql`${table.areaM2} > 0`),
    check("units_price_check", sql`${table.priceVnd} >= 0`),
    check("units_name_check", sql`length(trim(${table.name})) > 0`),
    index("units_listing_id_idx").on(table.listingId),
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
    /**
     * Unit-specific photo. Null for photos of the building/listing itself.
     * Unit photos belong to the building too, so deleting the building still
     * cascades through `listing_id`.
     */
    unitId: uuid("unit_id").references(() => units.id, {
      onDelete: "cascade",
    }),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    blurDataUrl: text("blur_data_url").notNull(),
    /**
     * Uploaded but not committed by the editor's Save action. Pending rows are
     * visible only in the editor/preview and are excluded from every public
     * read (YOW-0015 follow-up).
     */
    pending: boolean("pending").notNull().default(false),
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
    index("listing_images_unit_id_idx").on(table.unitId),
    // Building photos are ordered per listing; unit photos are ordered per unit.
    uniqueIndex("listing_images_listing_sort_order_idx")
      .on(table.listingId, table.sortOrder)
      .where(sql`${table.unitId} is null`),
    uniqueIndex("listing_images_unit_sort_order_idx")
      .on(table.unitId, table.sortOrder)
      .where(sql`${table.unitId} is not null`),
  ],
);

/**
 * One compressed, web-optimized video per row (YOW-0024).
 *
 * Only the 720p MP4 and its image poster are retained; the raw upload never
 * reaches R2. `provider` keeps R2 keys out of the UI so a later move to
 * Cloudflare Stream can add new rows without migrating existing ones.
 *
 * The three-video cap is enforced by a database trigger in migration 0015 as
 * well as by the import script, so a buggy writer cannot exceed it.
 */
export const listingVideos = pgTable(
  "listing_videos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    provider: text("provider").notNull().default("r2"),
    /** Public MP4 key in `yow-public`, e.g. `videos/<hash>-720.mp4`. */
    storageKey: text("storage_key").notNull(),
    /** Public poster derivative key, e.g. `listings/<hash>-1200.avif`. */
    posterKey: text("poster_key").notNull(),
    /** Provenance for offline imports; null for staff uploads. */
    sourceUrl: text("source_url"),
    titleVi: text("title_vi"),
    titleEn: text("title_en"),
    durationSeconds: numeric("duration_seconds", {
      precision: 6,
      scale: 2,
      mode: "number",
    }),
    width: integer("width"),
    height: integer("height"),
    /** Compressed MP4 size, not the source size. */
    sizeBytes: integer("size_bytes"),
    sortOrder: smallint("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "listing_videos_provider_check",
      sql`${table.provider} in ('r2', 'cloudflare_stream')`,
    ),
    uniqueIndex("listing_videos_listing_sort_order_idx").on(
      table.listingId,
      table.sortOrder,
    ),
    uniqueIndex("listing_videos_source_url_idx")
      .on(table.sourceUrl)
      .where(sql`${table.sourceUrl} is not null`),
    index("listing_videos_storage_key_idx").on(table.storageKey),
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
    /** Set when the upload belongs to a specific unit rather than the listing. */
    unitId: uuid("unit_id").references(() => units.id, {
      onDelete: "cascade",
    }),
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
