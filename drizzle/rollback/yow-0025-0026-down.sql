-- =============================================================================
-- Manual rollback for branch yow-0025-0026
--
-- Reverses, in this order (required: 0017's backfill reads columns from 0016):
--   1. drizzle/0017_complete_leper_queen.sql
--   2. drizzle/0016_curved_freak.sql
--
-- !! DESTRUCTIVE !!
-- This drops tables and columns together with any data stored in them:
-- listing_posts, posters, scrape_runs, district_listing_stats,
-- duplicate_candidates, listing_reports, moderation_actions, reporters, and all
-- listings columns added by these two migrations.
--
-- Before running:
--   1. Take a Neon branch / PITR bookmark (or pg_dump) of the production DB.
--   2. Review every statement below.
--   3. Run as a single transaction against the production database.
--
-- Later migrations (0018-0021) do not reference any object created by 0016 or
-- 0017, so they can remain applied after this rollback.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- Reverse of 0017_complete_leper_queen
-- -----------------------------------------------------------------------------

-- Index and constraints added to listings
DROP INDEX "listings_public_trust_idx";
ALTER TABLE "listings" DROP CONSTRAINT "listings_merged_into_id_listings_id_fk";
ALTER TABLE "listings" DROP CONSTRAINT "listings_review_status_check";
ALTER TABLE "listings" DROP CONSTRAINT "listings_fakeness_level_check";
ALTER TABLE "listings" DROP CONSTRAINT "listings_availability_score_check";
ALTER TABLE "listings" DROP CONSTRAINT "listings_listing_multiplier_check";

-- Tables created by 0017. Their indexes, checks and FKs are dropped with them.
-- Dropping "moderation_actions" also drops its identity sequence.
DROP TABLE "district_listing_stats";
DROP TABLE "duplicate_candidates";
DROP TABLE "listing_reports";
DROP TABLE "moderation_actions";
DROP TABLE "reporters";

-- Columns added to listings. This also reverses 0017's backfill UPDATE: the
-- values it wrote to min_price_vnd / expected_listed_days are dropped here
-- (first_seen_at / last_posted_at are dropped in the 0016 section below).
ALTER TABLE "listings"
  DROP COLUMN "expected_listed_days",
  DROP COLUMN "expected_listed_override_days",
  DROP COLUMN "listing_multiplier",
  DROP COLUMN "availability_score",
  DROP COLUMN "review_status",
  DROP COLUMN "reports_locked",
  DROP COLUMN "suppressed_until",
  DROP COLUMN "suppressed_reason",
  DROP COLUMN "availability_checked_at",
  DROP COLUMN "availability_snoozed_until",
  DROP COLUMN "min_price_vnd",
  DROP COLUMN "merged_into_id",
  DROP COLUMN "fakeness_level",
  DROP COLUMN "valid_fake_reports",
  DROP COLUMN "valid_unavailable_reports";

-- -----------------------------------------------------------------------------
-- Reverse of 0016_curved_freak
-- -----------------------------------------------------------------------------

-- Indexes and constraints added to listings
DROP INDEX "listings_import_review_idx";
DROP INDEX "listings_last_posted_at_idx";
ALTER TABLE "listings" DROP CONSTRAINT "listings_import_review_status_check";
ALTER TABLE "listings" DROP CONSTRAINT "listings_location_confidence_check";

-- Tables created by 0016. Their indexes, checks and FKs are dropped with them.
-- "listing_posts" is dropped before "posters" because it references it.
DROP TABLE "listing_posts";
DROP TABLE "posters";
DROP TABLE "scrape_runs";

-- Columns added to listings
ALTER TABLE "listings"
  DROP COLUMN "source_url",
  DROP COLUMN "first_seen_at",
  DROP COLUMN "last_posted_at",
  DROP COLUMN "import_review_status",
  DROP COLUMN "needs_location_review",
  DROP COLUMN "location_confidence",
  DROP COLUMN "outside_area",
  DROP COLUMN "extraction_confidence",
  DROP COLUMN "auto_published",
  DROP COLUMN "translation_provider";

COMMIT;
