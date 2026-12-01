CREATE TABLE "units" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid NOT NULL,
	"unit_number" text,
	"floor" smallint,
	"beds" smallint DEFAULT 0 NOT NULL,
	"baths" numeric(3, 1) DEFAULT 0 NOT NULL,
	"area_m2" numeric(8, 2) NOT NULL,
	"price_vnd" bigint NOT NULL,
	"status" text DEFAULT 'available' NOT NULL,
	"owner_type" text DEFAULT 'developer' NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "units_status_check" CHECK ("units"."status" in ('available', 'reserved', 'sold', 'rented', 'off_market')),
	CONSTRAINT "units_owner_type_check" CHECK ("units"."owner_type" in ('developer', 'individual')),
	CONSTRAINT "units_floor_check" CHECK ("units"."floor" is null or "units"."floor" >= 0),
	CONSTRAINT "units_area_check" CHECK ("units"."area_m2" > 0),
	CONSTRAINT "units_price_check" CHECK ("units"."price_vnd" >= 0),
	CONSTRAINT "units_unit_number_check" CHECK ("units"."unit_number" is null or length(trim("units"."unit_number")) > 0)
);
--> statement-breakpoint
ALTER TABLE "units" ADD CONSTRAINT "units_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "units_listing_id_idx" ON "units" USING btree ("listing_id");