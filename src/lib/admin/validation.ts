import { z } from "zod";

import { DISTRICTS, isKnownWard } from "@/lib/data/districts";
import { AMENITIES, PROPERTY_TYPES, VIEWS } from "@/lib/filters/schema";
import { normalizeSearchText } from "@/lib/filters/text";
import {
  UNIT_FEATURES,
  type Amenity,
  type DistrictId,
  type PropertyType,
  type UnitFeature,
  type ViewId,
} from "@/types/listing";

import type { AdminListing, AdminListingType } from "./types";

/**
 * Server-side validation for the listing editor (YOW-0015).
 *
 * The same module is imported by the editor's client components for inline
 * checks and by every Server Action, which re-validates the whole payload.
 * Issues carry a stable token (`required`, `tooLong`, …) rather than copy, so
 * the action can localize them with the admin dictionary.
 */

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Da Nang bounding box. Coordinates outside it are rejected on save. */
export const DA_NANG_BOUNDS = {
  minLat: 15.85,
  maxLat: 16.2,
  minLng: 107.9,
  maxLng: 108.4,
} as const;

export const ADMIN_LIMITS = {
  title: 200,
  description: 5000,
  street: 200,
  ward: 120,
  slug: 80,
  website: 300,
  password: 200,
  unitName: 80,
  altText: 300,
  units: 500,
  images: 200,
  uploadBytes: 15 * 1024 * 1024,
} as const;

export const ADMIN_KINDS = ["sale", "rent"] as const;
export const ADMIN_LISTING_TYPES = ["single", "building"] as const;
export const DISTRICT_IDS = DISTRICTS.map((district) => district.id) as [
  string,
  ...string[],
];

export type AdminValidationCode =
  | "required"
  | "tooLong"
  | "invalidNumber"
  | "invalidChoice"
  | "invalidSlug"
  | "outOfBounds"
  | "invalidDate"
  | "invalidUrl"
  | "negative"
  | "mustBePositive"
  | "singleNeedsPrice"
  | "buildingHasNoPrice"
  | "invalidJson";

/** Field issue keyed by form field name, carrying a validation token. */
export type AdminFieldIssues = Record<string, AdminValidationCode>;

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function isRealDate(value: string): boolean {
  if (!datePattern.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

const stringField = (max: number) => z.string().trim().max(max, "tooLong");
const optionalNumber = z.number().finite("invalidNumber").nullable();
const optionalInteger = z.number().int("invalidNumber").nullable();

export const listingInputSchema = z
  .object({
    id: z.uuid().optional(),
    version: z.number().int().min(1),
    slug: z
      .string()
      .trim()
      .max(ADMIN_LIMITS.slug, "tooLong")
      .refine(
        (value) => value === "" || SLUG_PATTERN.test(value),
        "invalidSlug",
      ),
    kind: z.enum(ADMIN_KINDS, "invalidChoice"),
    listingType: z.enum(ADMIN_LISTING_TYPES, "invalidChoice"),
    propertyType: z.enum(
      [...PROPERTY_TYPES] as [PropertyType, ...PropertyType[]],
      "invalidChoice",
    ),
    districtId: z.enum(DISTRICT_IDS, "invalidChoice"),
    titleVi: stringField(ADMIN_LIMITS.title),
    titleEn: stringField(ADMIN_LIMITS.title),
    descriptionVi: stringField(ADMIN_LIMITS.description),
    descriptionEn: stringField(ADMIN_LIMITS.description),
    street: stringField(ADMIN_LIMITS.street),
    ward: stringField(ADMIN_LIMITS.ward),
    lat: z
      .number("invalidNumber")
      .finite("invalidNumber")
      .min(DA_NANG_BOUNDS.minLat, "outOfBounds")
      .max(DA_NANG_BOUNDS.maxLat, "outOfBounds"),
    lng: z
      .number("invalidNumber")
      .finite("invalidNumber")
      .min(DA_NANG_BOUNDS.minLng, "outOfBounds")
      .max(DA_NANG_BOUNDS.maxLng, "outOfBounds"),
    listedAt: z
      .string()
      .refine((value) => value === "" || isRealDate(value), "invalidDate"),
    featured: z.boolean(),
    priceVnd: optionalInteger.refine(
      (value) => value === null || value >= 0,
      "negative",
    ),
    areaM2: optionalNumber.refine(
      (value) => value === null || value >= 0,
      "negative",
    ),
    beds: optionalInteger.refine(
      (value) => value === null || value >= 0,
      "negative",
    ),
    baths: optionalNumber.refine(
      (value) => value === null || value >= 0,
      "negative",
    ),
    websiteUrl: z
      .string()
      .trim()
      .max(ADMIN_LIMITS.website, "tooLong")
      .refine((value) => value === "" || isHttpUrl(value), "invalidUrl"),
    amenities: z.array(
      z.enum([...AMENITIES] as [Amenity, ...Amenity[]], "invalidChoice"),
    ),
    views: z.array(
      z.enum([...VIEWS] as [ViewId, ...ViewId[]], "invalidChoice"),
    ),
  })
  .superRefine((value, ctx) => {
    if (
      value.ward &&
      !isKnownWard(value.districtId as DistrictId, value.ward)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["ward"],
        message: "invalidChoice",
      });
    }

    if (value.listingType === "single") {
      if (value.priceVnd === null || value.areaM2 === null) {
        ctx.addIssue({
          code: "custom",
          path: ["priceVnd"],
          message: "singleNeedsPrice",
        });
      }
    } else if (
      value.priceVnd !== null ||
      value.areaM2 !== null ||
      value.beds !== null ||
      value.baths !== null
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["priceVnd"],
        message: "buildingHasNoPrice",
      });
    }
  });

export type ListingInput = z.infer<typeof listingInputSchema>;

export const unitInputSchema = z
  .object({
    id: z.uuid().optional(),
    name: z
      .string()
      .trim()
      .min(1, "required")
      .max(ADMIN_LIMITS.unitName, "tooLong"),
    floor: z
      .number()
      .int("invalidNumber")
      .min(0, "negative")
      .max(500, "invalidNumber"),
    descriptionVi: stringField(ADMIN_LIMITS.description),
    descriptionEn: stringField(ADMIN_LIMITS.description),
    beds: z
      .number()
      .int("invalidNumber")
      .min(0, "negative")
      .max(50, "invalidNumber"),
    baths: z.number().min(0, "negative").max(50, "invalidNumber"),
    areaM2: z
      .number()
      .positive("mustBePositive")
      .max(1_000_000, "invalidNumber"),
    priceVnd: z.number().int("invalidNumber").min(0, "negative"),
    status: z.enum(
      ["available", "reserved", "sold", "rented", "off_market"],
      "invalidChoice",
    ),
    ownerType: z.enum(["developer", "individual"], "invalidChoice"),
    views: z.array(
      z.enum([...VIEWS] as [ViewId, ...ViewId[]], "invalidChoice"),
    ),
    features: z.array(
      z.enum(
        [...UNIT_FEATURES] as [UnitFeature, ...UnitFeature[]],
        "invalidChoice",
      ),
    ),
  })
  .strict();

export type UnitInput = z.infer<typeof unitInputSchema>;

export const unitsInputSchema = z
  .array(unitInputSchema)
  .max(ADMIN_LIMITS.units);

export const imageAltSchema = z.object({
  id: z.uuid(),
  altVi: z.string().trim().max(ADMIN_LIMITS.altText, "tooLong"),
  altEn: z.string().trim().max(ADMIN_LIMITS.altText, "tooLong"),
});

/**
 * One row in the editor's photo list. Array order is the public order; the
 * action commits order, cover choice, alt text and deletions in one write.
 */
export const listingImagesInputSchema = z
  .array(
    imageAltSchema.extend({
      isCover: z.boolean(),
      deleted: z.boolean(),
    }),
  )
  .max(ADMIN_LIMITS.images);

export type ListingImageInput = z.infer<
  typeof listingImagesInputSchema
>[number];

/**
 * One entry per unit that has a photo manager on the editor page. Multiple
 * inputs share the `unitImages` name; the action parses each JSON entry.
 */
export const unitImagesInputSchema = z
  .array(
    z.object({
      unitId: z.uuid(),
      images: listingImagesInputSchema,
    }),
  )
  .max(ADMIN_LIMITS.units);

export type UnitImagesInput = z.infer<typeof unitImagesInputSchema>[number];

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);

    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Form parsing                                                        */
/* ------------------------------------------------------------------ */

function text(formData: FormData, name: string): string {
  const value = formData.get(name);

  return typeof value === "string" ? value : "";
}

function numberOrNull(formData: FormData, name: string): number | null {
  const raw = text(formData, name).trim();

  if (raw === "") {
    return null;
  }

  const value = Number(raw.replace(/,/g, ""));

  return Number.isFinite(value) ? value : Number.NaN;
}

function checked(formData: FormData, name: string): boolean {
  const value = formData.get(name);

  return value === "on" || value === "true" || value === "1";
}

function enumList<T extends string>(
  formData: FormData,
  name: string,
  allowed: readonly T[],
): T[] {
  return formData
    .getAll(name)
    .filter((value): value is string => typeof value === "string")
    .filter((value): value is T =>
      (allowed as readonly string[]).includes(value),
    );
}

/** Read the editor form into the schema's input shape. */
export function parseListingFormData(formData: FormData): unknown {
  return {
    id: text(formData, "id") || undefined,
    version: Number(text(formData, "version") || "1"),
    slug: text(formData, "slug"),
    kind: text(formData, "kind"),
    listingType: text(formData, "listingType"),
    propertyType: text(formData, "propertyType"),
    districtId: text(formData, "districtId"),
    titleVi: text(formData, "titleVi"),
    titleEn: text(formData, "titleEn"),
    descriptionVi: text(formData, "descriptionVi"),
    descriptionEn: text(formData, "descriptionEn"),
    street: text(formData, "street"),
    ward: text(formData, "ward"),
    lat: numberOrNull(formData, "lat"),
    lng: numberOrNull(formData, "lng"),
    listedAt: text(formData, "listedAt"),
    featured: checked(formData, "featured"),
    priceVnd: numberOrNull(formData, "priceVnd"),
    areaM2: numberOrNull(formData, "areaM2"),
    beds: numberOrNull(formData, "beds"),
    baths: numberOrNull(formData, "baths"),
    websiteUrl: text(formData, "websiteUrl"),
    amenities: enumList(formData, "amenities", AMENITIES),
    views: enumList(formData, "views", VIEWS),
  };
}

/** First issue per field, as a stable token. */
export function fieldIssues(error: z.ZodError): AdminFieldIssues {
  const issues: AdminFieldIssues = {};

  for (const issue of error.issues) {
    const path = issue.path.join(".") || "form";

    issues[path] ??= issue.message as AdminValidationCode;
  }

  return issues;
}

/* ------------------------------------------------------------------ */
/* Slugs                                                               */
/* ------------------------------------------------------------------ */

/** Dashboard-generated slugs stay short; collision suffixes can take them to 80. */
export const GENERATED_SLUG_MAX = 60;

function truncateSlug(value: string, max: number): string {
  if (value.length <= max) {
    return value;
  }

  const clipped = value.slice(0, max);
  const boundary = clipped.lastIndexOf("-");
  const trimmed = (
    boundary > 20 ? clipped.slice(0, boundary) : clipped
  ).replace(/-+$/g, "");

  return trimmed || "listing";
}

/** ASCII slug from the Vietnamese title; diacritics are stripped first. */
export function slugify(value: string): string {
  const base = normalizeSearchText(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return truncateSlug(base, GENERATED_SLUG_MAX) || "listing";
}

/** `base`, then `base-2`, `base-3`… until it is not in `taken`. */
export function uniqueSlug(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) {
    return base;
  }

  for (let suffix = 2; suffix < 10_000; suffix += 1) {
    const candidate = `${base}-${suffix}`;

    if (!taken.has(candidate)) {
      return candidate;
    }
  }

  throw new Error("Could not allocate a unique slug.");
}

/* ------------------------------------------------------------------ */
/* Publish gating                                                      */
/* ------------------------------------------------------------------ */

export type PublishProblem =
  | "title"
  | "description"
  | "address"
  | "coords"
  | "price"
  | "image"
  | "unit"
  | "slug";

export interface PublishCandidate {
  slug: string;
  listingType: AdminListingType;
  titleVi: string;
  titleEn: string;
  descriptionVi: string;
  descriptionEn: string;
  street: string;
  ward: string;
  lat: number;
  lng: number;
  priceVnd: number | null;
  areaM2: number | null;
  images: readonly unknown[];
  units: readonly { priceVnd: number; areaM2: number }[];
}

function nonEmpty(...values: string[]): boolean {
  return values.every((value) => value.trim().length > 0);
}

function inBounds(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= DA_NANG_BOUNDS.minLat &&
    lat <= DA_NANG_BOUNDS.maxLat &&
    lng >= DA_NANG_BOUNDS.minLng &&
    lng <= DA_NANG_BOUNDS.maxLng
  );
}

/** Everything publish requires. Pure so the editor and the action agree. */
export function getPublishProblems(
  listing: PublishCandidate,
): PublishProblem[] {
  const problems: PublishProblem[] = [];

  if (!SLUG_PATTERN.test(listing.slug)) {
    problems.push("slug");
  }

  if (!nonEmpty(listing.titleVi, listing.titleEn)) {
    problems.push("title");
  }

  if (!nonEmpty(listing.descriptionVi, listing.descriptionEn)) {
    problems.push("description");
  }

  if (!nonEmpty(listing.street, listing.ward)) {
    problems.push("address");
  }

  if (!inBounds(listing.lat, listing.lng)) {
    problems.push("coords");
  }

  if (listing.listingType === "single") {
    if (
      listing.priceVnd === null ||
      listing.priceVnd < 0 ||
      listing.areaM2 === null ||
      listing.areaM2 <= 0
    ) {
      problems.push("price");
    }
  } else if (listing.units.length === 0) {
    problems.push("unit");
  }

  if (listing.images.length === 0) {
    problems.push("image");
  }

  return problems;
}

/* ------------------------------------------------------------------ */
/* Audit diff                                                          */
/* ------------------------------------------------------------------ */

const AUDITED_FIELDS = [
  "slug",
  "kind",
  "listingType",
  "propertyType",
  "districtId",
  "titleVi",
  "titleEn",
  "descriptionVi",
  "descriptionEn",
  "street",
  "ward",
  "lat",
  "lng",
  "listedAt",
  "featured",
  "status",
  "publishedAt",
  "archivedAt",
  "priceVnd",
  "areaM2",
  "beds",
  "baths",
  "websiteUrl",
  "amenities",
  "views",
] as const satisfies readonly (keyof AdminListing)[];

export type AuditChanges = Record<string, { from: unknown; to: unknown }>;

/** Field-level before/after for the append-only audit log. */
export function diffAdminListing(
  before: Pick<AdminListing, (typeof AUDITED_FIELDS)[number]>,
  after: Pick<AdminListing, (typeof AUDITED_FIELDS)[number]>,
): AuditChanges {
  const changes: AuditChanges = {};

  for (const field of AUDITED_FIELDS) {
    const from = before[field];
    const to = after[field];

    if (JSON.stringify(from) !== JSON.stringify(to)) {
      changes[field] = { from, to };
    }
  }

  return changes;
}
