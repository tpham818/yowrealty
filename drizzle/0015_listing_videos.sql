CREATE TABLE "listing_videos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid NOT NULL,
	"provider" text DEFAULT 'r2' NOT NULL,
	"storage_key" text NOT NULL,
	"poster_key" text NOT NULL,
	"source_url" text,
	"title_vi" text,
	"title_en" text,
	"duration_seconds" numeric(6, 2),
	"width" integer,
	"height" integer,
	"size_bytes" integer,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "listing_videos_provider_check" CHECK ("listing_videos"."provider" in ('r2', 'cloudflare_stream'))
);
--> statement-breakpoint
ALTER TABLE "listing_videos" ADD CONSTRAINT "listing_videos_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "listing_videos_listing_sort_order_idx" ON "listing_videos" USING btree ("listing_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "listing_videos_source_url_idx" ON "listing_videos" USING btree ("source_url") WHERE "listing_videos"."source_url" is not null;--> statement-breakpoint
CREATE INDEX "listing_videos_storage_key_idx" ON "listing_videos" USING btree ("storage_key");
--> statement-breakpoint
-- YOW-0024: at most three videos per listing. The import script checks first
-- for a friendly message; this trigger is the backstop for every writer.
CREATE OR REPLACE FUNCTION "enforce_listing_video_limit"() RETURNS trigger AS $$
DECLARE
  video_count integer;
BEGIN
  SELECT count(*) INTO video_count
  FROM "listing_videos"
  WHERE "listing_id" = NEW."listing_id" AND "id" <> NEW."id";

  IF video_count >= 3 THEN
    RAISE EXCEPTION 'listing_videos_limit'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "listing_videos_limit_trigger"
BEFORE INSERT OR UPDATE OF "listing_id" ON "listing_videos"
FOR EACH ROW EXECUTE FUNCTION "enforce_listing_video_limit"();
