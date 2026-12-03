import type {
  Amenity,
  DistrictId,
  ListingKind,
  PropertyType,
  UnitFeature,
  UnitOwnerType,
  UnitStatus,
  ViewId,
} from "@/types/listing";

/** Dashboard domain model (YOW-0015). Not used by public components. */

export type AdminListingStatus = "draft" | "published" | "archived";
export type AdminListingType = "single" | "building";

export interface AdminUnit {
  id: string;
  name: string;
  floor: number;
  descriptionVi: string;
  descriptionEn: string;
  beds: number;
  baths: number;
  areaM2: number;
  priceVnd: number;
  status: UnitStatus;
  ownerType: UnitOwnerType;
  views: ViewId[];
  features: UnitFeature[];
  sortOrder: number;
  images: AdminImage[];
}

export interface AdminImage {
  id: string;
  listingId: string;
  /** Set for unit photos; null for building/listing photos. */
  unitId: string | null;
  storageKey: string | null;
  originalKey: string | null;
  externalUrl: string | null;
  width: number;
  height: number;
  blurDataUrl: string;
  /** Uploaded in the editor but not committed by Save yet. */
  pending: boolean;
  altVi: string;
  altEn: string;
  sortOrder: number;
  isCover: boolean;
  /** Resolved display URL; editor-only, never persisted. */
  url?: string;
}

export interface AdminListing {
  id: string;
  slug: string;
  kind: ListingKind;
  listingType: AdminListingType;
  propertyType: PropertyType;
  districtId: DistrictId;
  titleVi: string;
  titleEn: string;
  descriptionVi: string;
  descriptionEn: string;
  street: string;
  ward: string;
  lat: number;
  lng: number;
  /** ISO date (`YYYY-MM-DD`) for the form. */
  listedAt: string;
  featured: boolean;
  status: AdminListingStatus;
  publishedAt: string | null;
  archivedAt: string | null;
  version: number;
  priceVnd: number | null;
  areaM2: number | null;
  beds: number | null;
  baths: number | null;
  websiteUrl: string | null;
  amenities: Amenity[];
  views: ViewId[];
  units: AdminUnit[];
  images: AdminImage[];
  videos: AdminVideo[];
  createdAt: string;
  updatedAt: string;
}

/** Compressed 720p video row exposed to the editor (YOW-0024). */
export interface AdminVideo {
  id: string;
  listingId: string;
  provider: "r2" | "cloudflare_stream";
  storageKey: string;
  posterKey: string;
  sourceUrl: string | null;
  titleVi: string;
  titleEn: string;
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
  sizeBytes: number | null;
  sortOrder: number;
  /** Resolved display URLs; editor-only, never persisted. */
  url?: string;
  posterUrl?: string;
}

export interface AdminListingListItem {
  id: string;
  slug: string;
  titleVi: string;
  titleEn: string;
  kind: ListingKind;
  listingType: AdminListingType;
  propertyType: PropertyType;
  status: AdminListingStatus;
  featured: boolean;
  minPriceVnd: number | null;
  maxPriceVnd: number | null;
  imageCount: number;
  updatedAt: string;
}

export interface AdminListingFilters {
  q?: string;
  status?: AdminListingStatus | "all";
  kind?: ListingKind | "all";
  page?: number;
}

export interface AdminListingPage {
  items: AdminListingListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminCounts {
  draft: number;
  published: number;
  archived: number;
  total: number;
}

export interface AdminAuditEntry {
  id: number;
  listingId: string | null;
  listingSlug: string | null;
  listingTitleVi: string | null;
  listingTitleEn: string | null;
  action: string;
  changes: Record<string, unknown>;
  createdAt: string;
}

export type AdminMediaJobStatus = "queued" | "processing" | "ready" | "failed";

export interface AdminMediaJob {
  id: string;
  listingId: string;
  unitId: string | null;
  originalKey: string;
  status: AdminMediaJobStatus;
  error: string | null;
  attempts: number;
  createdAt: string;
}

/** Failed-action result shared by admin Server Actions. */
export interface AdminActionFailure {
  ok: false;
  code:
    | "unauthorized"
    | "validation"
    | "conflict"
    | "notFound"
    | "rate"
    | "captcha"
    | "config"
    | "server";
  /** Localized field errors keyed by form field name. */
  fieldErrors?: Record<string, string>;
  /** Localized summary message. */
  message: string;
}

export type AdminActionResult<T = undefined> =
  { ok: true; data?: T } | AdminActionFailure;
