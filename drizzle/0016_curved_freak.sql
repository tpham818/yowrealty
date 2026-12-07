CREATE TABLE "listing_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid,
	"poster_id" uuid,
	"source" text NOT NULL,
	"source_group_id" text NOT NULL,
	"external_post_id" text NOT NULL,
	"source_url" text,
	"posted_at" timestamp with time zone NOT NULL,
	"raw_text" text NOT NULL,
	"raw_payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"extracted" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"language" text,
	"kind" text,
	"price_vnd" bigint,
	"area_m2" numeric(8, 2),
	"beds" smallint,
	"baths" numeric(3, 1),
	"district_id" text,
	"ward" text,
	"street" text,
	"normalized_street" text,
	"lat" numeric(9, 6),
	"lng" numeric(9, 6),
	"location_confidence" text DEFAULT 'unknown' NOT NULL,
	"image_hashes" text[] DEFAULT '{}'::text[] NOT NULL,
	"image_keys" text[] DEFAULT '{}'::text[] NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"duplicate_of_listing_id" uuid,
	"duplicate_score" numeric(4, 3),
	"duplicate_reasons" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"extraction_confidence" numeric(3, 2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "listing_posts_kind_check" CHECK ("listing_posts"."kind" is null or "listing_posts"."kind" in ('rent', 'sale', 'unknown')),
	CONSTRAINT "listing_posts_location_confidence_check" CHECK ("listing_posts"."location_confidence" in ('high', 'low', 'unknown')),
	CONSTRAINT "listing_posts_status_check" CHECK ("listing_posts"."status" in ('new', 'linked', 'published', 'draft', 'reviewed', 'error'))
);
--> statement-breakpoint
CREATE TABLE "posters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" text NOT NULL,
	"external_id" text NOT NULL,
	"display_name" text NOT NULL,
	"profile_url" text,
	"is_fake" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "scrape_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_group_id" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"status" text DEFAULT 'running' NOT NULL,
	"posts_fetched" integer DEFAULT 0 NOT NULL,
	"posts_new" integer DEFAULT 0 NOT NULL,
	"offers" integer DEFAULT 0 NOT NULL,
	"ignored" integer DEFAULT 0 NOT NULL,
	"published" integer DEFAULT 0 NOT NULL,
	"drafted" integer DEFAULT 0 NOT NULL,
	"errors" integer DEFAULT 0 NOT NULL,
	"error_message" text,
	"cursor_before" text,
	"cursor_after" text,
	CONSTRAINT "scrape_runs_status_check" CHECK ("scrape_runs"."status" in ('running', 'success', 'partial', 'login_required', 'checkpoint', 'error'))
);
--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "source_url" text;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "first_seen_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "last_posted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "import_review_status" text DEFAULT 'reviewed' NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "needs_location_review" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "location_confidence" text DEFAULT 'high' NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "outside_area" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "extraction_confidence" numeric(3, 2);--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "auto_published" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "translation_provider" text;--> statement-breakpoint
ALTER TABLE "listing_posts" ADD CONSTRAINT "listing_posts_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listing_posts" ADD CONSTRAINT "listing_posts_poster_id_posters_id_fk" FOREIGN KEY ("poster_id") REFERENCES "public"."posters"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listing_posts" ADD CONSTRAINT "listing_posts_district_id_districts_id_fk" FOREIGN KEY ("district_id") REFERENCES "public"."districts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listing_posts" ADD CONSTRAINT "listing_posts_duplicate_of_listing_id_listings_id_fk" FOREIGN KEY ("duplicate_of_listing_id") REFERENCES "public"."listings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "listing_posts_source_external_post_id_idx" ON "listing_posts" USING btree ("source","external_post_id");--> statement-breakpoint
CREATE INDEX "listing_posts_listing_id_posted_at_idx" ON "listing_posts" USING btree ("listing_id","posted_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "listing_posts_poster_id_idx" ON "listing_posts" USING btree ("poster_id");--> statement-breakpoint
CREATE INDEX "listing_posts_posted_at_idx" ON "listing_posts" USING btree ("posted_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "listing_posts_status_idx" ON "listing_posts" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "posters_source_external_id_idx" ON "posters" USING btree ("source","external_id");--> statement-breakpoint
CREATE INDEX "scrape_runs_started_at_idx" ON "scrape_runs" USING btree ("started_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "scrape_runs_status_idx" ON "scrape_runs" USING btree ("status");--> statement-breakpoint
CREATE INDEX "listings_import_review_idx" ON "listings" USING btree ("import_review_status","needs_location_review","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "listings_last_posted_at_idx" ON "listings" USING btree ("last_posted_at" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_import_review_status_check" CHECK ("listings"."import_review_status" in ('pending', 'reviewed'));--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_location_confidence_check" CHECK ("listings"."location_confidence" in ('high', 'low', 'unknown'));