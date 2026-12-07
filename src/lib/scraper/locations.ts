import { DISTRICTS } from "@/lib/data/districts";
import type { DistrictId } from "@/types/listing";

import { normalizeText } from "./normalize";

/** District/ward/street extraction from free-text posts (YOW-0026). */

export interface WardMatch {
  districtId: DistrictId;
  ward: string;
}

function padded(text: string): string {
  return ` ${normalizeText(text)} `;
}

export function findDistrict(text: string): DistrictId | null {
  const haystack = padded(text);

  for (const district of DISTRICTS) {
    const name = normalizeText(district.name);
    if (name && haystack.includes(` ${name} `)) {
      return district.id;
    }
  }

  return null;
}

export function findWard(
  text: string,
  districtId?: DistrictId,
): WardMatch | null {
  const haystack = padded(text);

  for (const district of DISTRICTS) {
    if (districtId && district.id !== districtId) continue;

    for (const ward of district.wards) {
      const name = normalizeText(ward);
      if (name && haystack.includes(` ${name} `)) {
        return { districtId: district.id, ward };
      }
    }
  }

  return null;
}

export function findDistrictWard(text: string): {
  districtId: DistrictId | null;
  ward: string | null;
} {
  const ward = findWard(text);
  if (ward) {
    return { districtId: ward.districtId, ward: ward.ward };
  }

  return { districtId: findDistrict(text), ward: null };
}

const OUTSIDE_PATTERNS =
  /\b(hoi an|quang nam|dien ban|tam ky|thang binh|duy xuyen|dai loc|hue|quang ngai)\b/u;

/** The first group covers Hoi An/Quảng Nam; those posts are drafted. */
export function isOutsideDaNangText(text: string): boolean {
  return OUTSIDE_PATTERNS.test(normalizeText(text));
}

/**
 * Best-effort street line. It intentionally cuts at a comma/semicolon so a
 * captured street does not swallow the price or phone that follows.
 */
export function extractStreetLine(text: string): string | null {
  const patterns = [
    /(?:đường|duong|phố|pho|street)\s+([^\n,;|]+)/iu,
    /(?:đ\/c|dc|địa chỉ|dia chi|address)\s*[:\-]?\s*([^\n,;|]+)/iu,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    const value = match?.[1]?.trim();
    if (value) return value;
  }

  return null;
}
