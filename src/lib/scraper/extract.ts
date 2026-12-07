import type { DistrictId } from "@/types/listing";

import { classifyPost } from "./classify";
import { parseAreaM2, parseBaths, parseBeds } from "./facts";
import { geocodeStreet, type Gazetteer } from "./gazetteer";
import { detectLanguage, splitBilingual } from "./language";
import { extractStreetLine, findDistrictWard } from "./locations";
import { clamp } from "./normalize";
import { parsePhone } from "./phone";
import { parsePrice } from "./price";
import type { ExtractResult, ListingKind } from "./types";

/** A street at or above this length cannot be trusted to one midpoint. */
export const LOCATION_REVIEW_LENGTH_M = 500;

export interface ExtractOptions {
  defaultKind?: ListingKind;
  imageCount?: number;
  gazetteer?: Gazetteer | null;
  districtId?: DistrictId | null;
}

/**
 * Deterministic extraction for one post (YOW-0026).
 *
 * The model is not involved: prices, area, beds, baths, phone and location come
 * from tested parser modules. The caller can use `classification.class` to drop
 * wanted/spam/unknown posts before doing any further work.
 */
export function extractPost(
  text: string,
  options: ExtractOptions = {},
): ExtractResult {
  const classification = classifyPost(text, {
    defaultKind: options.defaultKind,
    imageCount: options.imageCount,
  });
  const language = detectLanguage(text);
  const bilingual = splitBilingual(text);

  const kind = classification.listingKind ?? options.defaultKind;
  const price = parsePrice(text, { kind });
  const phone = parsePhone(text);
  const areaM2 = parseAreaM2(text);
  const beds = parseBeds(text);
  const baths = parseBaths(text);

  const location = findDistrictWard(text);
  const districtId = options.districtId ?? location.districtId;
  const streetLine = extractStreetLine(text);
  const geocode = options.gazetteer
    ? geocodeStreet(text, options.gazetteer, { districtId })
    : null;

  const street = geocode?.street ?? streetLine;
  const locationReviewReason = !geocode
    ? "missing"
    : geocode.candidates.length > 1
      ? "ambiguous"
      : !geocode.districtMatch
        ? "mismatch"
        : geocode.lengthM >= LOCATION_REVIEW_LENGTH_M
          ? "long"
          : null;

  const locationConfidence = !geocode
    ? "unknown"
    : locationReviewReason === "long" ||
        locationReviewReason === "ambiguous" ||
        locationReviewReason === "mismatch"
      ? "low"
      : "high";

  const needsLocationReview =
    locationReviewReason !== null || districtId === null;

  const reasons = [...classification.reasons];
  if (!price) reasons.push("missing:price");
  if (areaM2 === null) reasons.push("missing:area");
  if (beds === null) reasons.push("missing:beds");
  if (!phone) reasons.push("missing:phone");
  if (!districtId) reasons.push("missing:district");
  if (!geocode) reasons.push("missing:street-match");
  if (locationReviewReason) {
    reasons.push(`location:${locationReviewReason}`);
  }

  let fieldScore = 0.3;
  if (price) fieldScore += 0.2;
  if (areaM2 !== null) fieldScore += 0.15;
  if (beds !== null) fieldScore += 0.1;
  if (phone) fieldScore += 0.1;
  if (districtId) fieldScore += 0.1;
  if (geocode) fieldScore += 0.1;
  if (bilingual) fieldScore += 0.05;

  const confidence = clamp(
    0.4 * classification.confidence + 0.6 * Math.min(fieldScore, 1),
    0.1,
    0.99,
  );

  return {
    classification,
    language,
    bilingual,
    price,
    phone,
    areaM2,
    beds,
    baths,
    street,
    streetCandidates: geocode?.candidates ?? (streetLine ? [streetLine] : []),
    ward: location.ward,
    districtId,
    lat: geocode?.lat ?? null,
    lng: geocode?.lng ?? null,
    locationConfidence,
    needsLocationReview,
    locationReviewReason,
    locationLengthM: geocode?.lengthM ?? null,
    confidence,
    reasons: reasons.slice(0, 16),
  };
}
