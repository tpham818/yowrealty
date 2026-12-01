import type { AdminListing } from "./types";
import type { Listing } from "@/types/listing";
import { resolveMediaUrl } from "@/lib/media/url";

/**
 * Map an admin row (including drafts) onto the public `Listing` shape so the
 * preview can reuse the real detail components. Missing publish-only numbers
 * become 0 rather than throwing; the preview banner names the draft state.
 */
function previewImages(
  images: AdminListing["images"],
  slug: string,
): Listing["images"] {
  return [...images]
    .sort(
      (left, right) =>
        Number(right.isCover) - Number(left.isCover) ||
        left.sortOrder - right.sortOrder,
    )
    .flatMap((image) => {
      try {
        return [
          {
            url: resolveMediaUrl(
              { storageKey: image.storageKey, externalUrl: image.externalUrl },
              slug,
            ),
            alt: { vi: image.altVi, en: image.altEn },
            width: image.width,
            height: image.height,
            blurDataUrl: image.blurDataUrl,
          },
        ];
      } catch {
        return [];
      }
    });
}

export function toPreviewListing(listing: AdminListing): Listing {
  const slug = listing.slug || "draft";
  const images = previewImages(listing.images, slug);

  const base = {
    id: listing.id,
    slug: listing.slug || "draft",
    kind: listing.kind,
    propertyType: listing.propertyType,
    title: { vi: listing.titleVi, en: listing.titleEn },
    description: { vi: listing.descriptionVi, en: listing.descriptionEn },
    address: {
      street: listing.street,
      ward: listing.ward,
      district: listing.districtId,
    },
    coords: { lat: listing.lat, lng: listing.lng },
    amenities: listing.amenities,
    views: listing.views,
    images,
    listedAt: listing.listedAt,
    featured: listing.featured,
  };

  if (listing.listingType === "building") {
    return {
      ...base,
      listingType: "building",
      units: listing.units.map((unit) => ({
        id: unit.id,
        name: unit.name,
        floor: unit.floor,
        description:
          unit.descriptionVi || unit.descriptionEn
            ? {
                vi: unit.descriptionVi || unit.descriptionEn,
                en: unit.descriptionEn || unit.descriptionVi,
              }
            : null,
        beds: unit.beds,
        baths: unit.baths,
        areaM2: unit.areaM2,
        priceVnd: unit.priceVnd,
        status: unit.status,
        ownerType: unit.ownerType,
        views: unit.views,
        features: unit.features,
        images: previewImages(unit.images, slug),
      })),
      websiteUrl: listing.websiteUrl ?? undefined,
    };
  }

  return {
    ...base,
    listingType: "single",
    priceVnd: listing.priceVnd ?? 0,
    areaM2: listing.areaM2 ?? 0,
    beds: listing.beds ?? 0,
    baths: listing.baths ?? 0,
  };
}
