ALTER TABLE "districts" ADD COLUMN "name" text;--> statement-breakpoint
UPDATE "districts" SET "name" = "name_vi";--> statement-breakpoint
ALTER TABLE "districts" ALTER COLUMN "name" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "street" text;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "ward" text;--> statement-breakpoint
UPDATE "listings"
SET
	"street" = "street_vi",
	"ward" = regexp_replace("ward_vi", '^(Phường|Xã)[[:space:]]+', '')
;--> statement-breakpoint
ALTER TABLE "listings" ALTER COLUMN "street" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ALTER COLUMN "ward" SET NOT NULL;
