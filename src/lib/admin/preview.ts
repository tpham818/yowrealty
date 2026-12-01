import type { AdminListing } from "./types";
import type { Listing } from "@/types/listing";
import { resolveMediaUrl } from "@/lib/media/url";

/**
 * Map an admin row (including drafts) onto the public `Listing` shape so the
 * preview can reuse the real detail components. Missing publish-only numbers
 * become 0 rather than throwing; the preview banner names the draft state.
 */
export function toPreviewListing(listing: AdminListing): Listing {
  const images = [...listing.images]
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
              listing.slug || "draft",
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

  const base = {
    id: listing.id,
    slug: listing.slug || "draft",
    kind: listing.kind,
    propertyType: listing.propertyType,
    title: { vi: listing.titleVi, en: listing.titleEn },
    description: { vi: listing.descriptionVi, en: listing.descriptionEn },
    address: {
      street: { vi: listing.streetVi, en: listing.streetEn },
      ward: { vi: listing.wardVi, en: listing.wardEn },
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
      unitsAvailable:
        listing.unitsAvailable ??
        listing.floorPlans.reduce((total, plan) => total + plan.available, 0),
      floorPlans: listing.floorPlans.map((plan) => ({
        id: plan.id,
        name: { vi: plan.nameVi, en: plan.nameEn },
        beds: plan.beds,
        baths: plan.baths,
        areaM2: plan.areaM2,
        priceVnd: plan.priceVnd,
        available: plan.available,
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
