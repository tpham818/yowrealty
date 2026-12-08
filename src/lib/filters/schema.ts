import { z } from "zod";

import type { Locale } from "@/i18n/routing";
import type {
  Amenity,
  ListingFilters,
  ListingKind,
  ListingSort,
  PropertyType,
  ViewId,
} from "@/types/listing";

/**
 * Results-page URL state.
 *
 * The URL is the only source of filter state. Parsing is pure and synchronous
 * so it can be unit-tested and reused by both the server route and the client
 * controls. Filtering, sorting and pagination themselves run in Postgres; this
 * module only normalizes URL values into a `ListingFilters` object.
 * Invalid or unknown values are ignored individually rather than failing the
 * whole object.
 */

export const LISTING_SORTS = [
  "recommended",
  "price-asc",
  "price-desc",
  "newest",
] as const satisfies readonly ListingSort[];

export const PROPERTY_TYPES = [
  "house",
  "townhouse",
  "villa",
  "apartment",
  "shophouse",
  "land",
] as const satisfies readonly PropertyType[];

export const AMENITIES = [
  "pool",
  "gym",
  "yoga_studio",
  "spa",
  "sauna",
  "jacuzzi",
  "garden",
  "park",
  "playground",
  "kids_club",
  "bbq_area",
  "rooftop_terrace",
  "outdoor_area",
  "tennis_court",
  "sports_court",
  "jogging_track",
  "clubhouse",
  "coworking_space",
  "library",
  "cinema",
  "mini_mart",
  "supermarket",
  "restaurant_cafe",
  "pharmacy",
  "clinic",
  "parking",
  "motorbike_parking",
  "ev_charging",
  "shuttle_bus",
  "elevator",
  "reception",
  "concierge",
  "security",
  "cctv",
  "access_control",
  "backup_generator",
  "fire_protection",
  "wheelchair_access",
  "furnished",
  "partially_furnished",
  "air_conditioning",
  "kitchen",
  "refrigerator",
  "microwave_oven",
  "dishwasher",
  "washer_dryer",
  "tv_cable",
  "wifi",
  "balcony",
  "private_terrace",
  "private_garden",
  "private_pool",
  "bathtub",
  "walk_in_closet",
  "storage",
  "maid_room",
  "private_entrance",
  "high_ceilings",
  "smart_home",
  "housekeeping",
  "cleaning_included",
  "laundry_service",
  "room_service",
  "maintenance",
  "property_management",
  "utilities_included",
  "management_fee_included",
  "parking_included",
  "airport_transfer",
  "dog_friendly",
  "cat_friendly",
  "children_welcome",
  "non_smoking",
] as const satisfies readonly Amenity[];

export const VIEWS = [
  "sea",
  "river",
  "city",
  "mountain",
  "beachfront",
  "riverfront",
  "lake",
  "park",
  "garden",
  "pool",
  "golf",
  "bridge",
  "landmark",
  "main_street",
  "walk_to_beach",
  "walk_to_river",
] as const satisfies readonly ViewId[];

const qSchema = z.string().trim().min(1).max(120);
const priceSchema = z.coerce.number().int().nonnegative();
const bedsSchema = z.coerce.number().int().min(1).max(10);
const bathsSchema = z.coerce.number().min(1).max(10);
const areaSchema = z.coerce.number().min(0);

export const filterParamsSchema = z.object({
  q: qSchema.optional(),
  minPrice: priceSchema.optional(),
  maxPrice: priceSchema.optional(),
  beds: bedsSchema.optional(),
  baths: bathsSchema.optional(),
  types: z.string().optional(), // comma-separated PropertyType
  amenities: z.string().optional(), // comma-separated Amenity
  views: z.string().optional(), // comma-separated ViewId
  minArea: areaSchema.optional(),
  maxArea: areaSchema.optional(),
  keywords: qSchema.optional(),
  hideFake: z.string().optional(),
  hideStale: z.string().optional(),
  hideUnavailableReports: z.string().optional(),
  sort: z.enum(LISTING_SORTS).default("recommended"),
});

const FILTER_KEYS = [
  "q",
  "minPrice",
  "maxPrice",
  "beds",
  "baths",
  "types",
  "amenities",
  "views",
  "minArea",
  "maxArea",
  "keywords",
  "hideFake",
  "hideStale",
  "hideUnavailableReports",
  "sort",
] as const;

const MULTI_VALUE_KEYS = new Set<(typeof FILTER_KEYS)[number]>([
  "types",
  "amenities",
  "views",
]);

export type RawFilterInput =
  URLSearchParams | Record<string, string | string[] | undefined>;

function readRawValue(
  input: RawFilterInput,
  key: (typeof FILTER_KEYS)[number],
): string | undefined {
  let values: string[];

  if (input instanceof URLSearchParams) {
    values = input.getAll(key);
  } else {
    const value = input[key];
    values = value === undefined ? [] : Array.isArray(value) ? value : [value];
  }

  const nonEmpty = values.map((value) => value.trim()).filter(Boolean);

  if (nonEmpty.length === 0) {
    return undefined;
  }

  return MULTI_VALUE_KEYS.has(key)
    ? nonEmpty.join(",")
    : (nonEmpty[0] ?? undefined);
}

function parseField<T>(schema: z.ZodType<T>, value: unknown): T | undefined {
  const result = schema.safeParse(value);

  return result.success ? result.data : undefined;
}

function parseList<T extends string>(
  raw: string | undefined,
  allowed: readonly T[],
): T[] | undefined {
  if (!raw) {
    return undefined;
  }

  const allowedSet = new Set<string>(allowed);
  const selected = raw
    .split(",")
    .map((value) => value.trim())
    .filter((value): value is T => allowedSet.has(value));

  return selected.length > 0 ? [...new Set(selected)] : undefined;
}

function swapInvertedRange(
  filters: ListingFilters,
  minKey: "minPrice" | "minArea",
  maxKey: "maxPrice" | "maxArea",
): void {
  const min = filters[minKey];
  const max = filters[maxKey];

  if (min !== undefined && max !== undefined && min > max) {
    filters[minKey] = max;
    filters[maxKey] = min;
  }
}

export function parseFilters(input: RawFilterInput): ListingFilters {
  const values = Object.fromEntries(
    FILTER_KEYS.map((key) => [key, readRawValue(input, key)]),
  ) as Record<(typeof FILTER_KEYS)[number], string | undefined>;

  const fields = filterParamsSchema.shape;
  const filters: ListingFilters = {};

  const q = parseField(fields.q, values.q);
  if (q !== undefined) filters.q = q;

  const minPrice = parseField(fields.minPrice, values.minPrice);
  if (minPrice !== undefined) filters.minPrice = minPrice;

  const maxPrice = parseField(fields.maxPrice, values.maxPrice);
  if (maxPrice !== undefined) filters.maxPrice = maxPrice;

  const beds = parseField(fields.beds, values.beds);
  if (beds !== undefined) filters.beds = beds;

  const baths = parseField(fields.baths, values.baths);
  if (baths !== undefined) filters.baths = baths;

  const types = parseList(values.types, PROPERTY_TYPES);
  if (types !== undefined) filters.types = types;

  const amenities = parseList(values.amenities, AMENITIES);
  if (amenities !== undefined) filters.amenities = amenities;

  const views = parseList(values.views, VIEWS);
  if (views !== undefined) filters.views = views;

  const minArea = parseField(fields.minArea, values.minArea);
  if (minArea !== undefined) filters.minArea = minArea;

  const maxArea = parseField(fields.maxArea, values.maxArea);
  if (maxArea !== undefined) filters.maxArea = maxArea;

  const keywords = parseField(fields.keywords, values.keywords);
  if (keywords !== undefined) filters.keywords = keywords;

  if (values.hideFake === "1" || values.hideFake === "true") {
    filters.hideFake = true;
  }

  if (values.hideStale === "1" || values.hideStale === "true") {
    filters.hideStale = true;
  }

  if (
    values.hideUnavailableReports === "1" ||
    values.hideUnavailableReports === "true"
  ) {
    filters.hideUnavailableReports = true;
  }

  swapInvertedRange(filters, "minPrice", "maxPrice");
  swapInvertedRange(filters, "minArea", "maxArea");

  filters.sort = parseField(fields.sort, values.sort) ?? "recommended";

  return filters;
}

export function filtersToSearchParams(
  filters: ListingFilters,
): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.q) params.set("q", filters.q);
  if (filters.minPrice !== undefined) {
    params.set("minPrice", String(filters.minPrice));
  }
  if (filters.maxPrice !== undefined) {
    params.set("maxPrice", String(filters.maxPrice));
  }
  if (filters.beds !== undefined) params.set("beds", String(filters.beds));
  if (filters.baths !== undefined) params.set("baths", String(filters.baths));
  if (filters.types?.length) params.set("types", filters.types.join(","));
  if (filters.amenities?.length) {
    params.set("amenities", filters.amenities.join(","));
  }
  if (filters.views?.length) params.set("views", filters.views.join(","));
  if (filters.minArea !== undefined) {
    params.set("minArea", String(filters.minArea));
  }
  if (filters.maxArea !== undefined) {
    params.set("maxArea", String(filters.maxArea));
  }
  if (filters.keywords) params.set("keywords", filters.keywords);
  if (filters.hideFake) params.set("hideFake", "1");
  if (filters.hideStale) params.set("hideStale", "1");
  if (filters.hideUnavailableReports) {
    params.set("hideUnavailableReports", "1");
  }
  if (filters.sort && filters.sort !== "recommended") {
    params.set("sort", filters.sort);
  }

  return params;
}

export function serializeFilters(filters: ListingFilters): string {
  return filtersToSearchParams(filters).toString();
}

function resultsPath(kind: ListingKind): "/buy" | "/rent" {
  return kind === "sale" ? "/buy" : "/rent";
}

/**
 * The listing-kind switcher navigates between two static routes. Compatible
 * filters are preserved, but price is dropped because sale and rent ranges are
 * not comparable.
 */
export function switchListingKind(
  kind: ListingKind,
  filters: ListingFilters,
  locale: Locale,
): string {
  const search = serializeFilters({
    q: filters.q,
    types: filters.types,
    beds: filters.beds,
    baths: filters.baths,
    minArea: filters.minArea,
    maxArea: filters.maxArea,
    amenities: filters.amenities,
    views: filters.views,
    keywords: filters.keywords,
    district: filters.district,
    hideFake: filters.hideFake,
    hideStale: filters.hideStale,
    hideUnavailableReports: filters.hideUnavailableReports,
    sort: filters.sort,
  });

  return `/${locale}${resultsPath(kind)}${search ? `?${search}` : ""}`;
}
