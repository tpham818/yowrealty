DROP INDEX "listing_images_listing_sort_order_idx";--> statement-breakpoint
ALTER TABLE "listing_images" ADD COLUMN "unit_id" uuid;--> statement-breakpoint
ALTER TABLE "media_jobs" ADD COLUMN "unit_id" uuid;--> statement-breakpoint
ALTER TABLE "listing_images" ADD CONSTRAINT "listing_images_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_jobs" ADD CONSTRAINT "media_jobs_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "listing_images_unit_id_idx" ON "listing_images" USING btree ("unit_id");--> statement-breakpoint
CREATE UNIQUE INDEX "listing_images_unit_sort_order_idx" ON "listing_images" USING btree ("unit_id","sort_order") WHERE "listing_images"."unit_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "listing_images_listing_sort_order_idx" ON "listing_images" USING btree ("listing_id","sort_order") WHERE "listing_images"."unit_id" is null;