const DIACRITIC_MARKS = /[\u0300-\u036f]/g;

/** Lowercase, strip Vietnamese diacritics and collapse whitespace. */
export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(DIACRITIC_MARKS, "")
    .replace(/đ/g, "d")
    .replace(/\s+/g, " ")
    .trim();
}
