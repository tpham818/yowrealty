-- Backfill before the columns become required. Existing room numbers become
-- unit names; legacy rows without one get a stable placeholder.
UPDATE "units"
SET "name" = COALESCE(NULLIF(trim("unit_number"), ''), 'Unit ' || ("sort_order" + 1))
WHERE "name" IS NULL OR trim("name") = '';--> statement-breakpoint
UPDATE "units" SET "floor" = 0 WHERE "floor" IS NULL;--> statement-breakpoint
ALTER TABLE "units" DROP CONSTRAINT "units_unit_number_check";--> statement-breakpoint
ALTER TABLE "units" DROP CONSTRAINT "units_floor_check";--> statement-breakpoint
ALTER TABLE "units" ALTER COLUMN "name" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "units" ALTER COLUMN "floor" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "units" DROP COLUMN "unit_number";--> statement-breakpoint
ALTER TABLE "units" ADD CONSTRAINT "units_name_check" CHECK (length(trim("units"."name")) > 0);--> statement-breakpoint
ALTER TABLE "units" ADD CONSTRAINT "units_floor_check" CHECK ("units"."floor" >= 0);
