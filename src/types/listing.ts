/**
 * Listing domain model (overview §6).
 *
 * Prices are integer VND amounts with no currency symbols or floats. Rent
 * prices are monthly. Fixtures are JSON-serializable: no `Date` objects and no
 * functions.
 */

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
  | "pool"
  | "gym"
  | "elevator"
  | "parking"
  | "furnished"
  | "balcony"
  | "security";

export type ViewId = "sea" | "river" | "city" | "mountain";

export interface Coords {
  lat: number;
  lng: number;
}

export interface District {
  id: DistrictId;
  name: LocalizedText;
  /** Representative point for the district (map centering only). */
  coords: Coords;
}

export interface ListingImage {
  url: string;
  alt: LocalizedText;
  /** Seed/R2 metadata; the `fill` layout does not require it at render time. */
  width?: number;
  height?: number;
  blurDataUrl?: string;
}

export interface ListingAddress {
  street: LocalizedText;
  ward: LocalizedText;
  district: DistrictId;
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
  /** ISO date (`YYYY-MM-DD`), newest first when sorting by "newest". */
  listedAt: string;
  featured?: boolean;
}

export interface SingleListing extends ListingBase {
  listingType: "single";
  priceVnd: number;
  areaM2: number;
  beds: number;
  baths: number;
}

export interface FloorPlan {
  id: string;
  name: LocalizedText;
  beds: number;
  baths: number;
  areaM2: number;
  priceVnd: number;
  /** Remaining units for this plan; may be 0 while the plan stays listed. */
  available: number;
}

export interface BuildingListing extends ListingBase {
  listingType: "building";
  /** Sum of `floorPlans[].available`; there is no single beds/baths/area. */
  unitsAvailable: number;
  floorPlans: FloorPlan[];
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
