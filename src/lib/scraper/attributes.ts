import { getDistrict } from "@/lib/data/districts";
import { PROPERTY_TYPE_LABELS } from "@/lib/data/taxonomy";
import type {
  Amenity,
  DistrictId,
  ListingKind,
  PropertyType,
  ViewId,
} from "@/types/listing";

import { normalizeText } from "./normalize";

/** Best-effort taxonomy from free text; all values are optional. */

export function inferPropertyType(text: string): PropertyType {
  const value = normalizeText(text);

  if (/\b(biet thu|villa)\b/u.test(value)) return "villa";
  if (/\b(nha pho|townhouse)\b/u.test(value)) return "townhouse";
  if (/\b(shophouse|mat bang)\b/u.test(value)) return "shophouse";
  if (/\b(dat|land)\b/u.test(value)) return "land";
  if (/\b(chung cu|can ho|apartment|studio|condo)\b/u.test(value)) {
    return "apartment";
  }
  if (/\b(nha nguyen can|nha rieng|house)\b/u.test(value)) return "house";

  return "apartment";
}

const AMENITY_PATTERNS: Array<[Amenity, RegExp]> = [
  ["pool", /\b(ho boi|pool)\b/u],
  ["gym", /\b(gym|phong gym)\b/u],
  ["elevator", /\b(thang may|elevator)\b/u],
  ["parking", /\b(bai xe|dau xe|parking|cho dau xe)\b/u],
  ["furnished", /\b(noi that|furnished|full noi that)\b/u],
  ["balcony", /\b(ban cong|balcony)\b/u],
  ["security", /\b(an ninh|bao ve|security)\b/u],
  ["air_conditioning", /\b(dieu hoa|may lanh|air conditioning|aircon)\b/u],
  ["washer_dryer", /\b(may giat|washer|may say)\b/u],
  ["refrigerator", /\b(tu lanh|fridge|refrigerator)\b/u],
  ["kitchen", /\b(nha bep|kitchen)\b/u],
  ["wifi", /\b(wifi|internet)\b/u],
  ["dog_friendly", /\b(thu cung|pet friendly|dog friendly)\b/u],
];

export function inferAmenities(text: string): Amenity[] {
  const value = normalizeText(text);
  return AMENITY_PATTERNS.filter(([, pattern]) => pattern.test(value)).map(
    ([amenity]) => amenity,
  );
}

const VIEW_PATTERNS: Array<[ViewId, RegExp]> = [
  ["sea", /\b(view bien|huong bien|sea view)\b/u],
  ["river", /\b(view song|song han|river view)\b/u],
  ["city", /\b(view thanh pho|city view)\b/u],
  ["mountain", /\b(view nui|mountain view)\b/u],
  ["beachfront", /\b(mat tien bien|beachfront)\b/u],
  ["riverfront", /\b(mat tien song|riverfront)\b/u],
  ["park", /\b(view cong vien|park view)\b/u],
  ["pool", /\b(view ho boi|pool view)\b/u],
  ["walk_to_beach", /\b(gan bien|cach bien|walk to beach)\b/u],
  ["main_street", /\b(mat tien|main street)\b/u],
];

export function inferViews(text: string): ViewId[] {
  const value = normalizeText(text);
  return VIEW_PATTERNS.filter(([, pattern]) => pattern.test(value)).map(
    ([view]) => view,
  );
}

export interface ListingTitleInput {
  kind: ListingKind;
  propertyType: PropertyType;
  beds: number | null;
  street: string | null;
  ward: string | null;
  districtId: DistrictId | null;
}

function compact(value: string): string {
  return value.replace(/\s+/g, " ").trim().slice(0, 200);
}

export function buildListingTitles(input: ListingTitleInput): {
  vi: string;
  en: string;
} {
  const property = PROPERTY_TYPE_LABELS[input.propertyType];
  const district = input.districtId ? getDistrict(input.districtId) : undefined;
  const place = [
    input.street ? `đường ${input.street}` : null,
    input.ward,
    !input.ward && district ? district.name : null,
  ].filter(Boolean);

  const viParts = [
    input.kind === "rent" ? "Cho thuê" : "Bán",
    input.beds ? `${input.beds}PN` : null,
    property.vi.toLowerCase(),
    place.length > 0 ? place.join(", ") : null,
  ].filter(Boolean);

  const enParts = [
    input.beds ? `${input.beds}-bedroom` : null,
    property.en.toLowerCase(),
    input.kind === "rent" ? "for rent" : "for sale",
    place.length > 0 ? `in ${place.join(", ")}` : null,
  ].filter(Boolean);

  return {
    vi: compact(viParts.join(" ")),
    en: compact(enParts.join(" ")),
  };
}
