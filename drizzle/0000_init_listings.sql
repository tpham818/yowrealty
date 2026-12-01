CREATE EXTENSION IF NOT EXISTS unaccent;--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE TABLE "districts" (
	"id" text PRIMARY KEY NOT NULL,
	"name_vi" text NOT NULL,
	"name_en" text NOT NULL,
	"lat" numeric(9, 6) NOT NULL,
	"lng" numeric(9, 6) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "floor_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid NOT NULL,
	"name_vi" text NOT NULL,
	"name_en" text NOT NULL,
	"beds" smallint NOT NULL,
	"baths" numeric(3, 1) NOT NULL,
	"area_m2" numeric(8, 2) NOT NULL,
	"price_vnd" bigint NOT NULL,
	"available" integer NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "floor_plans_available_check" CHECK ("floor_plans"."available" >= 0)
);
--> statement-breakpoint
CREATE TABLE "listing_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid NOT NULL,
	"storage_key" text,
	"original_key" text,
	"external_url" text,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"blur_data_url" text NOT NULL,
	"alt_vi" text NOT NULL,
	"alt_en" text NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"is_cover" boolean DEFAULT false NOT NULL,
	CONSTRAINT "image_has_source" CHECK (("listing_images"."storage_key" is null) <> ("listing_images"."external_url" is null))
);
--> statement-breakpoint
CREATE TABLE "listings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"kind" text NOT NULL,
	"listing_type" text NOT NULL,
	"property_type" text NOT NULL,
	"district_id" text NOT NULL,
	"title_vi" text NOT NULL,
	"title_en" text NOT NULL,
	"description_vi" text NOT NULL,
	"description_en" text NOT NULL,
	"street_vi" text NOT NULL,
	"street_en" text NOT NULL,
	"ward_vi" text NOT NULL,
	"ward_en" text NOT NULL,
	"lat" numeric(9, 6) NOT NULL,
	"lng" numeric(9, 6) NOT NULL,
	"listed_at" timestamp with time zone NOT NULL,
	"featured" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"published_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"price_vnd" bigint,
	"area_m2" numeric(8, 2),
	"beds" smallint,
	"baths" numeric(3, 1),
	"units_available" integer,
	"website_url" text,
	"amenities" text[] DEFAULT '{}'::text[] NOT NULL,
	"views" text[] DEFAULT '{}'::text[] NOT NULL,
	"search_text" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "listings_slug_unique" UNIQUE("slug"),
	CONSTRAINT "listings_kind_check" CHECK ("listings"."kind" in ('sale', 'rent')),
	CONSTRAINT "listings_listing_type_check" CHECK ("listings"."listing_type" in ('single', 'building')),
	CONSTRAINT "listings_property_type_check" CHECK ("listings"."property_type" in ('house', 'townhouse', 'villa', 'apartment', 'shophouse', 'land')),
	CONSTRAINT "listings_status_check" CHECK ("listings"."status" in ('draft', 'published', 'archived')),
	CONSTRAINT "single_has_numbers" CHECK ("listings"."listing_type" <> 'single' or ("listings"."price_vnd" is not null and "listings"."area_m2" is not null)),
	CONSTRAINT "published_has_date" CHECK ("listings"."status" <> 'published' or "listings"."published_at" is not null)
);
--> statement-breakpoint
ALTER TABLE "floor_plans" ADD CONSTRAINT "floor_plans_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listing_images" ADD CONSTRAINT "listing_images_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_district_id_districts_id_fk" FOREIGN KEY ("district_id") REFERENCES "public"."districts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "floor_plans_listing_id_idx" ON "floor_plans" USING btree ("listing_id");--> statement-breakpoint
CREATE INDEX "listing_images_listing_id_idx" ON "listing_images" USING btree ("listing_id");--> statement-breakpoint
CREATE UNIQUE INDEX "listing_images_listing_sort_order_idx" ON "listing_images" USING btree ("listing_id","sort_order");--> statement-breakpoint
CREATE INDEX "listings_status_kind_listed_at_idx" ON "listings" USING btree ("status","kind","listed_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "listings_district_id_idx" ON "listings" USING btree ("district_id");--> statement-breakpoint
CREATE INDEX "listings_amenities_idx" ON "listings" USING gin ("amenities");--> statement-breakpoint
CREATE INDEX "listings_views_idx" ON "listings" USING gin ("views");--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "search_vector" tsvector;--> statement-breakpoint
CREATE OR REPLACE FUNCTION listings_search_vector_refresh() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
	NEW.updated_at = now();
	NEW.search_vector = to_tsvector('simple', unaccent(coalesce(NEW.search_text, '')));
	RETURN NEW;
END
$$;--> statement-breakpoint
CREATE TRIGGER listings_search_vector_refresh
	BEFORE INSERT OR UPDATE ON listings
	FOR EACH ROW EXECUTE FUNCTION listings_search_vector_refresh();--> statement-breakpoint
CREATE INDEX "listings_search_vector_idx" ON "listings" USING gin ("search_vector");--> statement-breakpoint
CREATE INDEX "listings_search_text_trgm_idx" ON "listings" USING gin ("search_text" gin_trgm_ops);--> statement-breakpoint
CREATE MATERIALIZED VIEW "listing_summary" AS
SELECT
	l.id,
	l.slug,
	l.kind,
	l.status,
	l.featured,
	l.listed_at,
	coalesce(min(p.price_vnd), l.price_vnd)::bigint AS min_price_vnd,
	coalesce(max(p.price_vnd), l.price_vnd)::bigint AS max_price_vnd,
	coalesce(min(p.area_m2), l.area_m2)::numeric(8, 2) AS min_area_m2,
	coalesce(max(p.area_m2), l.area_m2)::numeric(8, 2) AS max_area_m2,
	coalesce(max(p.beds), l.beds)::smallint AS max_beds,
	coalesce(max(p.baths), l.baths)::numeric(3, 1) AS max_baths,
	coalesce(sum(p.available), l.units_available)::integer AS units_available
FROM listings l
LEFT JOIN floor_plans p ON p.listing_id = l.id
GROUP BY l.id;--> statement-breakpoint
CREATE UNIQUE INDEX "listing_summary_id_idx" ON "listing_summary" ("id");--> statement-breakpoint
CREATE INDEX "listing_summary_status_kind_listed_at_idx" ON "listing_summary" ("status", "kind", "listed_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "listing_summary_price_idx" ON "listing_summary" ("min_price_vnd", "max_price_vnd");--> statement-breakpoint
CREATE INDEX "listing_summary_area_idx" ON "listing_summary" ("min_area_m2", "max_area_m2");--> statement-breakpoint
CREATE INDEX "listing_summary_beds_baths_idx" ON "listing_summary" ("max_beds", "max_baths");
--> statement-breakpoint
DO $$
BEGIN
	EXECUTE format('ALTER DATABASE %I SET statement_timeout = %L', current_database(), '10s');
END
$$;
