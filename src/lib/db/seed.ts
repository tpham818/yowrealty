import { eq, sql } from "drizzle-orm";

import { BLOG_FIXTURES } from "@/lib/data/blog-fixtures";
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

const { districts, listings, units, listingImages, blogPosts } = schema;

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
    street: listing.address.street,
    ward: listing.address.ward,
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
    websiteUrl: isBuilding ? (listing.websiteUrl ?? null) : null,
    amenities: listing.amenities,
    views: listing.views,
    searchText: buildListingSearchText(listing),
  };
}

export async function seedDatabase(
  db: Database,
  options: SeedOptions = {},
): Promise<{ listings: number; districts: number; blogPosts: number }> {
  assertResetAllowed(options.reset);

  if (options.reset) {
    // Children cascade from listings.
    await db.delete(listings);
    await db.delete(districts);
    await db.delete(blogPosts);
  }

  await db
    .insert(districts)
    .values(
      DISTRICTS.map((district, index) => ({
        id: district.id,
        name: district.name,
        lat: district.coords.lat,
        lng: district.coords.lng,
        sortOrder: index,
      })),
    )
    .onConflictDoUpdate({
      target: districts.id,
      set: {
        name: sql`excluded.name`,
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

    await db.delete(units).where(eq(units.listingId, saved.id));
    await db.delete(listingImages).where(eq(listingImages.listingId, saved.id));

    if (listing.listingType === "building") {
      const insertedUnits = await db
        .insert(units)
        .values(
          listing.units.map((unit, index) => ({
            listingId: saved.id,
            name: unit.name,
            floor: unit.floor,
            descriptionVi: unit.description?.vi ?? null,
            descriptionEn: unit.description?.en ?? null,
            beds: unit.beds,
            baths: unit.baths,
            areaM2: unit.areaM2,
            priceVnd: unit.priceVnd,
            status: unit.status,
            ownerType: unit.ownerType,
            views: unit.views,
            features: unit.features,
            sortOrder: index,
          })),
        )
        .returning({ id: units.id, sortOrder: units.sortOrder });
      const unitIdByOrder = new Map(
        insertedUnits.map((unit) => [unit.sortOrder, unit.id]),
      );

      // Unit photos are stored in the shared image table, scoped by unitId.
      const unitImages = listing.units.flatMap((unit, index) =>
        unit.images.map((image, imageIndex) => ({
          listingId: saved.id,
          unitId: unitIdByOrder.get(index) ?? null,
          storageKey: null,
          originalKey: null,
          externalUrl: image.url,
          width: image.width ?? IMAGE_MEDIA.width,
          height: image.height ?? IMAGE_MEDIA.height,
          blurDataUrl: image.blurDataUrl ?? IMAGE_MEDIA.blurDataUrl,
          pending: false,
          altVi: image.alt.vi,
          altEn: image.alt.en,
          sortOrder: imageIndex,
          isCover: imageIndex === 0,
        })),
      );

      if (unitImages.length > 0) {
        await db.insert(listingImages).values(unitImages);
      }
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
        pending: false,
        altVi: image.alt.vi,
        altEn: image.alt.en,
        sortOrder: index,
        isCover: index === 0,
      })),
    );
  }

  // Blog fixtures seed a fresh database. `do nothing` keeps staff edits safe
  // when the seed is re-run later.
  for (const post of BLOG_FIXTURES) {
    const status = post.status ?? "published";

    if (status === "published" && !post.date) {
      throw new Error(
        `Published blog fixture "${post.slug}" is missing a publish date.`,
      );
    }

    await db
      .insert(blogPosts)
      .values({
        slug: post.slug,
        category: post.category,
        status,
        titleVi: post.title.vi,
        titleEn: post.title.en,
        excerptVi: post.excerpt.vi,
        excerptEn: post.excerpt.en,
        bodyVi: post.body.vi.join("\n\n"),
        bodyEn: post.body.en.join("\n\n"),
        coverImageUrl: post.image?.src ?? "",
        coverAltVi: post.image?.alt.vi ?? "",
        coverAltEn: post.image?.alt.en ?? "",
        publishedAt:
          status === "published" && post.date
            ? new Date(`${post.date}T00:00:00.000Z`)
            : null,
        archivedAt: null,
        version: 1,
      })
      .onConflictDoNothing({ target: blogPosts.slug });
  }

  await refreshListingSummary(db);

  return {
    listings: ALL_LISTINGS.length,
    districts: DISTRICTS.length,
    blogPosts: BLOG_FIXTURES.length,
  };
}
