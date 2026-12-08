ALTER TABLE "listings" DROP CONSTRAINT "listings_property_type_check";--> statement-breakpoint
UPDATE "listings" SET "property_type" = 'house' WHERE "property_type" = 'townhouse';--> statement-breakpoint
UPDATE "listings" SET "property_type" = 'commercial' WHERE "property_type" = 'shophouse';--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_property_type_check" CHECK ("listings"."property_type" in ('house', 'villa', 'apartment', 'commercial', 'land'));
