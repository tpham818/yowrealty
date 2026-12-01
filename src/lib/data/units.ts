import type {
  ListingImage,
  LocalizedText,
  Unit,
  UnitFeature,
  UnitOwnerType,
  UnitStatus,
  ViewId,
} from "@/types/listing";

/** Compact fixture helper: most seed units are available developer stock. */
export function unit(
  id: string,
  name: string,
  floor: number,
  beds: number,
  baths: number,
  areaM2: number,
  priceVnd: number,
  options: {
    status?: UnitStatus;
    ownerType?: UnitOwnerType;
    images?: ListingImage[];
    description?: LocalizedText;
    views?: ViewId[];
    features?: UnitFeature[];
  } = {},
): Unit {
  return {
    id,
    name,
    floor,
    description: options.description ?? null,
    beds,
    baths,
    areaM2,
    priceVnd,
    status: options.status ?? "available",
    ownerType: options.ownerType ?? "developer",
    // All seeded buildings include a city view; override for corner/sea/river
    // units below.
    views: options.views ?? ["city"],
    // Most seeded units have windows; balcony/western bathroom vary by unit.
    features: options.features ?? ["windows"],
    images: options.images ?? [],
  };
}
