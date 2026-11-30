import {
  type inferParserType,
  parseAsArrayOf,
  parseAsFloat,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
} from "nuqs";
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
 * so it can be unit-tested and used by the browser without a server round trip.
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
  "elevator",
  "parking",
  "furnished",
  "balcony",
  "security",
] as const satisfies readonly Amenity[];

export const VIEWS = [
  "sea",
  "river",
  "city",
  "mountain",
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

  swapInvertedRange(filters, "minPrice", "maxPrice");
  swapInvertedRange(filters, "minArea", "maxArea");

  filters.sort = parseField(fields.sort, values.sort) ?? "recommended";

  return filters;
}

/** nuqs parsers used by the results page. Same keys as the URL schema. */
export const filterParsers = {
  q: parseAsString,
  minPrice: parseAsInteger,
  maxPrice: parseAsInteger,
  beds: parseAsInteger,
  baths: parseAsFloat,
  types: parseAsArrayOf(parseAsStringLiteral(PROPERTY_TYPES)),
  amenities: parseAsArrayOf(parseAsStringLiteral(AMENITIES)),
  views: parseAsArrayOf(parseAsStringLiteral(VIEWS)),
  minArea: parseAsFloat,
  maxArea: parseAsFloat,
  keywords: parseAsString,
  sort: parseAsStringLiteral(LISTING_SORTS).withDefault("recommended"),
};

export type FilterQueryState = inferParserType<typeof filterParsers>;

function toRawValue(
  value: string | number | null | undefined,
): string | undefined {
  return value === null || value === undefined ? undefined : String(value);
}

/**
 * Normalize parsed URL state through the same pure pipeline as a deep link, so
 * out-of-range numbers and inverted ranges behave identically on first load and
 * after a history change.
 */
export function toListingFilters(
  state: Partial<FilterQueryState>,
): ListingFilters {
  return parseFilters({
    q: toRawValue(state.q),
    minPrice: toRawValue(state.minPrice),
    maxPrice: toRawValue(state.maxPrice),
    beds: toRawValue(state.beds),
    baths: toRawValue(state.baths),
    types: state.types?.join(","),
    amenities: state.amenities?.join(","),
    views: state.views?.join(","),
    minArea: toRawValue(state.minArea),
    maxArea: toRawValue(state.maxArea),
    keywords: toRawValue(state.keywords),
    sort: toRawValue(state.sort),
  });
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
    sort: filters.sort,
  });

  return `/${locale}${resultsPath(kind)}${search ? `?${search}` : ""}`;
}
