import type {
  Amenity,
  ListingKind,
  LocalizedText,
  PropertyType,
  ViewId,
} from "@/types/listing";

/**
 * Localized labels for structured listing values.
 *
 * Search derives its keyword vocabulary from these labels, and the UI renders
 * chips/checkboxes from the same maps, so a new enum member fails typecheck
 * everywhere it must be handled.
 */

export const KIND_LABELS: Record<ListingKind, LocalizedText> = {
  sale: { vi: "Đang bán", en: "For sale" },
  rent: { vi: "Cho thuê", en: "For rent" },
};

export const PROPERTY_TYPE_LABELS: Record<PropertyType, LocalizedText> = {
  house: { vi: "Nhà riêng", en: "House" },
  townhouse: { vi: "Nhà phố", en: "Townhouse" },
  villa: { vi: "Biệt thự", en: "Villa" },
  apartment: { vi: "Căn hộ", en: "Apartment" },
  shophouse: { vi: "Shophouse", en: "Shophouse" },
  land: { vi: "Đất nền", en: "Land" },
};

export const AMENITY_LABELS: Record<Amenity, LocalizedText> = {
  pool: { vi: "Hồ bơi", en: "Pool" },
  gym: { vi: "Gym", en: "Gym" },
  elevator: { vi: "Thang máy", en: "Elevator" },
  parking: { vi: "Chỗ đậu xe", en: "Parking" },
  furnished: { vi: "Nội thất", en: "Furnished" },
  balcony: { vi: "Ban công", en: "Balcony" },
  security: { vi: "An ninh 24/7", en: "24/7 security" },
};

export const VIEW_LABELS: Record<ViewId, LocalizedText> = {
  sea: { vi: "Biển", en: "Sea" },
  river: { vi: "Sông", en: "River" },
  city: { vi: "Thành phố", en: "City" },
  mountain: { vi: "Núi", en: "Mountain" },
};
