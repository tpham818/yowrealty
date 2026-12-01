-- Preserve existing inventory: expand each floor-plan row into one unit per
-- available count. Sold-out plans keep a single sold unit so their price and
-- area stay visible until staff replace them with real unit data.
INSERT INTO "units" (
	"listing_id",
	"beds",
	"baths",
	"area_m2",
	"price_vnd",
	"status",
	"owner_type",
	"sort_order"
)
SELECT
	p."listing_id",
	p."beds",
	p."baths",
	p."area_m2",
	p."price_vnd",
	CASE WHEN p."available" > 0 THEN 'available' ELSE 'sold' END,
	'developer',
	(p."sort_order" * 1000 + series.n)::smallint
FROM "floor_plans" p
CROSS JOIN LATERAL generate_series(1, GREATEST(p."available", 1)) AS series(n);--> statement-breakpoint
DROP MATERIALIZED VIEW IF EXISTS "listing_summary";--> statement-breakpoint
DROP TABLE "floor_plans" CASCADE;--> statement-breakpoint
ALTER TABLE "listings" DROP COLUMN "units_available";--> statement-breakpoint
CREATE MATERIALIZED VIEW "listing_summary" AS
SELECT
	l.id,
	l.slug,
	l.kind,
	l.status,
	l.featured,
	l.listed_at,
	coalesce(min(u.price_vnd) filter (where u.status = 'available'), min(u.price_vnd), l.price_vnd)::bigint AS min_price_vnd,
	coalesce(max(u.price_vnd) filter (where u.status = 'available'), max(u.price_vnd), l.price_vnd)::bigint AS max_price_vnd,
	coalesce(min(u.area_m2) filter (where u.status = 'available'), min(u.area_m2), l.area_m2)::numeric(8, 2) AS min_area_m2,
	coalesce(max(u.area_m2) filter (where u.status = 'available'), max(u.area_m2), l.area_m2)::numeric(8, 2) AS max_area_m2,
	coalesce(max(u.beds) filter (where u.status = 'available'), max(u.beds), l.beds)::smallint AS max_beds,
	coalesce(max(u.baths) filter (where u.status = 'available'), max(u.baths), l.baths)::numeric(3, 1) AS max_baths,
	(CASE WHEN count(u.id) > 0 THEN count(u.id) FILTER (WHERE u.status = 'available') END)::integer AS units_available
FROM listings l
LEFT JOIN units u ON u.listing_id = l.id
GROUP BY l.id;--> statement-breakpoint
CREATE UNIQUE INDEX "listing_summary_id_idx" ON "listing_summary" ("id");--> statement-breakpoint
CREATE INDEX "listing_summary_status_kind_listed_at_idx" ON "listing_summary" ("status", "kind", "listed_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "listing_summary_price_idx" ON "listing_summary" ("min_price_vnd", "max_price_vnd");--> statement-breakpoint
CREATE INDEX "listing_summary_area_idx" ON "listing_summary" ("min_area_m2", "max_area_m2");--> statement-breakpoint
CREATE INDEX "listing_summary_beds_baths_idx" ON "listing_summary" ("max_beds", "max_baths");
