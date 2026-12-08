/**
 * Listing domain model (overview §6).
 *
 * Prices are integer VND amounts with no currency symbols or floats. Rent
 * prices are monthly. Fixtures are JSON-serializable: no `Date` objects and no
 * functions.
 */

import type {
  FakenessLevel,
  UnavailableReportLevel,
} from "@/lib/trust/fakeness";

export type LocalizedText = { vi: string; en: string };

export type ListingKind = "sale" | "rent";

export type PropertyType =
  "house" | "townhouse" | "villa" | "apartment" | "shophouse" | "land";

export type DistrictId =
  | "hai-chau"
  | "son-tra"
  | "ngu-hanh-son"
  | "thanh-khe"
  | "lien-chieu"
  | "cam-le"
  | "hoa-vang";

export type Amenity =
  // Wellness & leisure
  | "pool"
  | "gym"
  | "yoga_studio"
  | "spa"
  | "sauna"
  | "jacuzzi"
  // Outdoor & family
  | "garden"
  | "park"
  | "playground"
  | "kids_club"
  | "bbq_area"
  | "rooftop_terrace"
  | "outdoor_area"
  | "tennis_court"
  | "sports_court"
  | "jogging_track"
  // Community & work
  | "clubhouse"
  | "coworking_space"
  | "library"
  | "cinema"
  // Convenience
  | "mini_mart"
  | "supermarket"
  | "restaurant_cafe"
  | "pharmacy"
  | "clinic"
  // Parking & transport
  | "parking"
  | "motorbike_parking"
  | "ev_charging"
  | "shuttle_bus"
  // Safety & operations
  | "elevator"
  | "reception"
  | "concierge"
  | "security"
  | "cctv"
  | "access_control"
  | "backup_generator"
  | "fire_protection"
  | "wheelchair_access"
  // In-unit
  | "furnished"
  | "partially_furnished"
  | "air_conditioning"
  | "kitchen"
  | "refrigerator"
  | "microwave_oven"
  | "dishwasher"
  | "washer_dryer"
  | "tv_cable"
  | "wifi"
  | "balcony"
  | "private_terrace"
  | "private_garden"
  | "private_pool"
  | "bathtub"
  | "walk_in_closet"
  | "storage"
  | "maid_room"
  | "private_entrance"
  | "high_ceilings"
  | "smart_home"
  // Services & management
  | "housekeeping"
  | "cleaning_included"
  | "laundry_service"
  | "room_service"
  | "maintenance"
  | "property_management"
  | "utilities_included"
  | "management_fee_included"
  | "parking_included"
  | "airport_transfer"
  // Policies
  | "dog_friendly"
  | "cat_friendly"
  | "children_welcome"
  | "non_smoking";

export type ViewId =
  | "sea"
  | "river"
  | "city"
  | "mountain"
  | "beachfront"
  | "riverfront"
  | "lake"
  | "park"
  | "garden"
  | "pool"
  | "golf"
  | "bridge"
  | "landmark"
  | "main_street"
  | "walk_to_beach"
  | "walk_to_river";

export interface Coords {
  lat: number;
  lng: number;
}

export interface District {
  id: DistrictId;
  /** Vietnamese display name. Shown unchanged on both locales. */
  name: string;
  /** Representative point for the district (map centering only). */
  coords: Coords;
  /** Static ward names for the editor dropdown. Also Vietnamese-only. */
  wards: readonly string[];
}

export interface ListingImage {
  url: string;
  alt: LocalizedText;
  /** Seed/R2 metadata; the `fill` layout does not require it at render time. */
  width?: number;
  height?: number;
  blurDataUrl?: string;
}

export type VideoProvider = "r2" | "cloudflare_stream";

/**
 * A web-optimized listing video (YOW-0024).
 *
 * Only the detail/unit gallery reads videos; card, map, home and similar-home
 * queries deliberately omit the array so they stay image-only.
 */
export interface ListingVideo {
  id: string;
  provider: VideoProvider;
  /** Playable MP4 URL (R2 today). */
  url: string;
  /** Image used as the <video poster> and gallery thumbnail. */
  posterUrl: string;
  /** Optional title; falls back to the listing title. */
  title: LocalizedText | null;
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
}

export interface ListingAddress {
  /** Vietnamese street line. Not translated for the English site. */
  street: string;
  /** Vietnamese ward name from `District.wards`. */
  ward: string;
  district: DistrictId;
}

/**
 * Public trust signals for a listing (YOW-0025).
 *
 * Poster identity, poster status and expected listing days are intentionally
 * absent: they are admin-only and must never reach a public payload.
 */
export interface ListingTrust {
  /** Stored 0.05–1.000 availability score. */
  availabilityScore: number;
  /** Whole days since the latest source post; null for manual listings. */
  daysSincePosted: number | null;
  lastPostedAt: string | null;
  fakeness: FakenessLevel;
  unavailableReports: number;
  unavailableWarning: UnavailableReportLevel;
  /** Admin confirmed the listing is a real, active property. */
  verified?: boolean;
}

interface ListingBase {
  id: string;
  slug: string;
  kind: ListingKind;
  propertyType: PropertyType;
  title: LocalizedText;
  description: LocalizedText;
  address: ListingAddress;
  coords: Coords;
  amenities: Amenity[];
  views: ViewId[];
  images: ListingImage[];
  /**
   * Detail-gallery videos only. Undefined/empty on card, map, home and similar
   * reads, which never query `listing_videos`.
   */
  videos?: ListingVideo[];
  /** ISO date (`YYYY-MM-DD`), newest first when sorting by "newest". */
  listedAt: string;
  featured?: boolean;
  /** YOW-0025 meters. Optional only for older serialized fixtures. */
  trust?: ListingTrust;
  /**
   * Public path after `/homes/` when it differs from `slug`. Unit pages use
   * `building-slug/units/unit-id` while keeping `slug` as the building slug so
   * contact links still resolve the parent listing.
   */
  urlPath?: string;
}

export interface SingleListing extends ListingBase {
  listingType: "single";
  priceVnd: number;
  areaM2: number;
  beds: number;
  baths: number;
}

export const UNIT_STATUSES = [
  "available",
  "reserved",
  "sold",
  "rented",
  "off_market",
] as const;

export type UnitStatus = (typeof UNIT_STATUSES)[number];

export const UNIT_OWNER_TYPES = ["developer", "individual"] as const;

export type UnitOwnerType = (typeof UNIT_OWNER_TYPES)[number];

/** Features that belong to one unit rather than the whole building. */
export const UNIT_FEATURES = [
  "balcony",
  "windows",
  "western_bathroom",
] as const;

export type UnitFeature = (typeof UNIT_FEATURES)[number];

/**
 * One physical unit inside a building. Units are the source of truth for
 * availability and price; the building page aggregates them.
 */
export interface Unit {
  id: string;
  /** Required identifier; usually the room number, but can be any label. */
  name: string;
  floor: number;
  /** Unit-specific copy; null falls back to the building description. */
  description: LocalizedText | null;
  beds: number;
  baths: number;
  areaM2: number;
  priceVnd: number;
  status: UnitStatus;
  ownerType: UnitOwnerType;
  /** Subset of the building's views, specific to this unit. */
  views: ViewId[];
  /** Unit-only features such as a balcony or an enclosed western bathroom. */
  features: UnitFeature[];
  /** Unit-specific photos; the unit page falls back to building photos. */
  images: ListingImage[];
}

export interface BuildingListing extends ListingBase {
  listingType: "building";
  /** There is no single beds/baths/area; ranges come from available units. */
  units: Unit[];
  /** Optional official project website, shown on the detail page. */
  websiteUrl?: string;
}

export type Listing = SingleListing | BuildingListing;

export type ListingSort = "recommended" | "price-asc" | "price-desc" | "newest";

/**
 * Parsed filter object from the results page URL (YOW-0007/0008).
 *
 * Bed/bath filters are "at least" filters; price and area filters match when
 * the listing's range overlaps the requested range.
 */
export interface ListingFilters {
  kind?: ListingKind;
  q?: string;
  keywords?: string;
  minPrice?: number;
  maxPrice?: number;
  beds?: number;
  baths?: number;
  types?: PropertyType[];
  amenities?: Amenity[];
  views?: ViewId[];
  district?: DistrictId;
  featured?: boolean;
  minArea?: number;
  maxArea?: number;
  /** Public trust filters (YOW-0025). */
  hideFake?: boolean;
  hideStale?: boolean;
  /** Hide listings that verified users have reported as unavailable. */
  hideUnavailableReports?: boolean;
  sort?: ListingSort;
}

/**
 * Numeric ranges derived from a listing. The only shape cards, filters,
 * sorting and map pills should read from — never branch on `listingType` in UI.
 */
export interface ListingSummary {
  minPriceVnd: number;
  maxPriceVnd: number;
  minAreaM2: number;
  maxAreaM2: number;
  minBeds: number;
  maxBeds: number;
  minBaths: number;
  maxBaths: number;
  /** Buildings only. */
  unitsAvailable?: number;
}

/**
 * Slim listing projection for map markers and popups.
 *
 * The map shows every matching listing, even when the results list is
 * paginated, so it ships only the fields a marker or popup reads. Build it with
 * `toMapListing`; full `Listing` rows stay server-side.
 */
export interface MapListing {
  id: string;
  slug: string;
  kind: ListingKind;
  listingType: "single" | "building";
  propertyType: PropertyType;
  title: LocalizedText;
  address: ListingAddress;
  coords: Coords;
  images: ListingImage[];
  listedAt: string;
  summary: ListingSummary;
}
