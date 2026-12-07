CREATE TABLE "district_listing_stats" (
	"scope" text NOT NULL,
	"season" text NOT NULL,
	"median_days" numeric(6, 1) NOT NULL,
	"sample_size" integer NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "district_listing_stats_season_check" CHECK ("district_listing_stats"."season" in ('high', 'low'))
);
--> statement-breakpoint
CREATE TABLE "duplicate_candidates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_a_id" uuid NOT NULL,
	"listing_b_id" uuid NOT NULL,
	"image_similarity" numeric(4, 3),
	"street_distance_m" numeric(8, 1),
	"status" text DEFAULT 'pending' NOT NULL,
	"reasons" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone,
	CONSTRAINT "duplicate_candidates_status_check" CHECK ("duplicate_candidates"."status" in ('pending', 'merged', 'rejected'))
);
--> statement-breakpoint
CREATE TABLE "listing_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid NOT NULL,
	"reporter_id" uuid NOT NULL,
	"category" text NOT NULL,
	"status" text DEFAULT 'valid' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "listing_reports_category_check" CHECK ("listing_reports"."category" in ('fake', 'unavailable', 'wrong_info', 'duplicate')),
	CONSTRAINT "listing_reports_status_check" CHECK ("listing_reports"."status" in ('valid', 'invalid'))
);
--> statement-breakpoint
CREATE TABLE "moderation_actions" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "moderation_actions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"target_type" text NOT NULL,
	"target_id" uuid NOT NULL,
	"action" text NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "moderation_actions_target_type_check" CHECK ("moderation_actions"."target_type" in ('listing', 'poster'))
);
--> statement-breakpoint
CREATE TABLE "reporters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"verified_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reporters_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "expected_listed_days" numeric(6, 1);--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "expected_listed_override_days" numeric(6, 1);--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "listing_multiplier" numeric(4, 2) DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "availability_score" numeric(4, 3) DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "review_status" text DEFAULT 'unreviewed' NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "reports_locked" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "suppressed_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "suppressed_reason" text;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "availability_checked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "availability_snoozed_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "min_price_vnd" bigint;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "merged_into_id" uuid;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "fakeness_level" text DEFAULT 'green' NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "valid_fake_reports" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "valid_unavailable_reports" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "duplicate_candidates" ADD CONSTRAINT "duplicate_candidates_listing_a_id_listings_id_fk" FOREIGN KEY ("listing_a_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "duplicate_candidates" ADD CONSTRAINT "duplicate_candidates_listing_b_id_listings_id_fk" FOREIGN KEY ("listing_b_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listing_reports" ADD CONSTRAINT "listing_reports_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listing_reports" ADD CONSTRAINT "listing_reports_reporter_id_reporters_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."reporters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "district_listing_stats_scope_season_idx" ON "district_listing_stats" USING btree ("scope","season");--> statement-breakpoint
CREATE INDEX "duplicate_candidates_status_idx" ON "duplicate_candidates" USING btree ("status","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "duplicate_candidates_listing_a_idx" ON "duplicate_candidates" USING btree ("listing_a_id");--> statement-breakpoint
CREATE INDEX "duplicate_candidates_listing_b_idx" ON "duplicate_candidates" USING btree ("listing_b_id");--> statement-breakpoint
CREATE UNIQUE INDEX "listing_reports_listing_reporter_category_idx" ON "listing_reports" USING btree ("listing_id","reporter_id","category");--> statement-breakpoint
CREATE INDEX "listing_reports_listing_category_idx" ON "listing_reports" USING btree ("listing_id","category");--> statement-breakpoint
CREATE INDEX "listing_reports_created_at_idx" ON "listing_reports" USING btree ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "moderation_actions_created_at_idx" ON "moderation_actions" USING btree ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "moderation_actions_target_idx" ON "moderation_actions" USING btree ("target_type","target_id");--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_merged_into_id_listings_id_fk" FOREIGN KEY ("merged_into_id") REFERENCES "public"."listings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "listings_public_trust_idx" ON "listings" USING btree ("status","review_status","suppressed_until","merged_into_id");--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_review_status_check" CHECK ("listings"."review_status" in ('unreviewed', 'verified_real', 'confirmed_fake'));--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_fakeness_level_check" CHECK ("listings"."fakeness_level" in ('green', 'orange', 'dark_orange', 'red'));--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_availability_score_check" CHECK ("listings"."availability_score" >= 0.05 and "listings"."availability_score" <= 1);--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_listing_multiplier_check" CHECK ("listings"."listing_multiplier" >= 1 and "listings"."listing_multiplier" <= 5);--> statement-breakpoint
UPDATE "listings"
SET "first_seen_at" = coalesce("first_seen_at", "listed_at"),
    "last_posted_at" = coalesce("last_posted_at", "listed_at"),
    "min_price_vnd" = coalesce("min_price_vnd", "price_vnd"),
    "expected_listed_days" = coalesce("expected_listed_days", 21);