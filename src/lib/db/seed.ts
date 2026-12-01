import { eq, sql } from "drizzle-orm";

import { DISTRICTS } from "@/lib/data/districts";
import { IMAGE_MEDIA } from "@/lib/data/images";
import { ALL_LISTINGS } from "@/lib/data/listings";
import type { Database } from "@/lib/listings/db-repository";
import { buildListingSearchText } from "@/lib/listings/search-text";
import type { Listing } from "@/types/listing";

import { refreshListingSummary } from "./maintenance";
import * as schema from "./schema";

export { refreshListingSummary };

/**
 * Convert the fixture set into database rows.
 *
 * Idempotent by design: districts and listings upsert on their natural keys,
 * and child rows are replaced. `--reset` is refused in production. Taxonomies
 * stay in code (they are UI vocabulary), so only their codes are stored.
 */

const { districts, listings, floorPlans, listingImages } = schema;

export interface SeedOptions {
  /** Delete listings and districts before inserting. Local development only. */
  reset?: boolean;
}

export function assertResetAllowed(reset: boolean | undefined): void {
  if (!reset) {
    return;
  }

  if (
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL_ENV === "production"
  ) {
    throw new Error(
      "db:seed --reset is refused in production. Use a Neon branch instead.",
    );
  }
}

function listedAt(listing: Listing): Date {
  return new Date(`${listing.listedAt}T00:00:00.000Z`);
}

function listingRow(listing: Listing) {
  const isBuilding = listing.listingType === "building";

  return {
    slug: listing.slug,
    kind: listing.kind,
    listingType: listing.listingType,
    propertyType: listing.propertyType,
    districtId: listing.address.district,
    titleVi: listing.title.vi,
    titleEn: listing.title.en,
    descriptionVi: listing.description.vi,
    descriptionEn: listing.description.en,
    streetVi: listing.address.street.vi,
    streetEn: listing.address.street.en,
    wardVi: listing.address.ward.vi,
    wardEn: listing.address.ward.en,
    lat: listing.coords.lat,
    lng: listing.coords.lng,
    listedAt: listedAt(listing),
    featured: Boolean(listing.featured),
    status: "published" as const,
    publishedAt: listedAt(listing),
    archivedAt: null,
    version: 1,
    priceVnd: isBuilding ? null : listing.priceVnd,
    areaM2: isBuilding ? null : listing.areaM2,
    beds: isBuilding ? null : listing.beds,
    baths: isBuilding ? null : listing.baths,
    unitsAvailable: isBuilding ? listing.unitsAvailable : null,
    websiteUrl: isBuilding ? (listing.websiteUrl ?? null) : null,
    amenities: listing.amenities,
    views: listing.views,
    searchText: buildListingSearchText(listing),
  };
}

export async function seedDatabase(
  db: Database,
  options: SeedOptions = {},
): Promise<{ listings: number; districts: number }> {
  assertResetAllowed(options.reset);

  if (options.reset) {
    // Children cascade from listings.
    await db.delete(listings);
    await db.delete(districts);
  }

  await db
    .insert(districts)
    .values(
      DISTRICTS.map((district, index) => ({
        id: district.id,
        nameVi: district.name.vi,
        nameEn: district.name.en,
        lat: district.coords.lat,
        lng: district.coords.lng,
        sortOrder: index,
      })),
    )
    .onConflictDoUpdate({
      target: districts.id,
      set: {
        nameVi: sql`excluded.name_vi`,
        nameEn: sql`excluded.name_en`,
        lat: sql`excluded.lat`,
        lng: sql`excluded.lng`,
        sortOrder: sql`excluded.sort_order`,
      },
    });

  for (const listing of ALL_LISTINGS) {
    const row = listingRow(listing);
    const [saved] = await db
      .insert(listings)
      .values(row)
      .onConflictDoUpdate({
        target: listings.slug,
        set: row,
      })
      .returning({ id: listings.id });

    if (!saved) {
      throw new Error(`Seeding listing "${listing.slug}" returned no id.`);
    }

    await db.delete(floorPlans).where(eq(floorPlans.listingId, saved.id));
    await db.delete(listingImages).where(eq(listingImages.listingId, saved.id));

    if (listing.listingType === "building") {
      await db.insert(floorPlans).values(
        listing.floorPlans.map((plan, index) => ({
          listingId: saved.id,
          nameVi: plan.name.vi,
          nameEn: plan.name.en,
          beds: plan.beds,
          baths: plan.baths,
          areaM2: plan.areaM2,
          priceVnd: plan.priceVnd,
          available: plan.available,
          sortOrder: index,
        })),
      );
    }

    await db.insert(listingImages).values(
      listing.images.map((image, index) => ({
        listingId: saved.id,
        storageKey: null,
        originalKey: null,
        externalUrl: image.url,
        width: image.width ?? IMAGE_MEDIA.width,
        height: image.height ?? IMAGE_MEDIA.height,
        blurDataUrl: image.blurDataUrl ?? IMAGE_MEDIA.blurDataUrl,
        altVi: image.alt.vi,
        altEn: image.alt.en,
        sortOrder: index,
        isCover: index === 0,
      })),
    );
  }

  await refreshListingSummary(db);

  return { listings: ALL_LISTINGS.length, districts: DISTRICTS.length };
}
