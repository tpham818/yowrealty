/**
 * Text normalization for scraped Facebook posts (YOW-0026).
 *
 * Matching is diacritic-free and lowercase, but the original text is always
 * kept for display and provenance. Vietnamese `đ` is handled separately because
 * NFD does not decompose it.
 */

export function stripDiacritics(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

/**
 * Matching key: lowercase, diacritic-free, punctuation collapsed to spaces.
 * `Đường 30/4, Hải Châu` and `duong 30/4 hai chau` both become `duong 30 4 hai
 * chau`, so phrase and street matching do not depend on commas or dots.
 */
export function normalizeText(value: string): string {
  return stripDiacritics(value)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Street keys also drop the `Đường`/`Phố`/`Street` prefix. */
export function normalizeStreetName(value: string): string {
  return normalizeText(value)
    .replace(/\b(duong|pho|street|st)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Digits only, for phone matching. */
export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function roundTo(value: number, digits = 0): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
