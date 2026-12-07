/** Shared types for the Facebook-group scraper (YOW-0026). */

export type ListingKind = "rent" | "sale";

export type PostClass = "offer" | "wanted" | "spam" | "unknown";

export type LanguageCode = "vi" | "en" | "mixed" | "unknown";

export type LocationConfidence = "high" | "low" | "unknown";

export interface PriceParse {
  /** Amount in the post's currency. */
  amount: number;
  currency: "VND" | "USD";
  /** Canonical integer VND. */
  vnd: number;
  /** The exact substring that produced this value. */
  raw: string;
  /** 0–1; parsers should be explicit about weak shorthand like `1xx`. */
  confidence: number;
}

export interface PhoneParse {
  /** `+84` followed by 9 digits. */
  e164: string;
  /** `0` followed by 9 digits. */
  local: string;
  raw: string;
}

export interface Classification {
  class: PostClass;
  listingKind: ListingKind | null;
  confidence: number;
  reasons: string[];
}

export interface BilingualSplit {
  vi: string;
  en: string;
}

export interface FetchedPost {
  externalPostId: string;
  url: string;
  authorName: string;
  authorId: string | null;
  postedAt: Date;
  text: string;
  imageUrls: string[];
}

export interface ExtractResult {
  classification: Classification;
  language: LanguageCode;
  bilingual: BilingualSplit | null;
  price: PriceParse | null;
  phone: PhoneParse | null;
  areaM2: number | null;
  beds: number | null;
  baths: number | null;
  street: string | null;
  streetCandidates: string[];
  ward: string | null;
  districtId: string | null;
  lat: number | null;
  lng: number | null;
  locationConfidence: LocationConfidence;
  needsLocationReview: boolean;
  locationReviewReason:
    | "long"
    | "ambiguous"
    | "mismatch"
    | "missing"
    | null;
  locationLengthM: number | null;
  confidence: number;
  reasons: string[];
}
