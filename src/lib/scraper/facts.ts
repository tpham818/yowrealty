import { normalizeText } from "./normalize";

/** Small deterministic fact parsers used by the classifier and extractor. */

function decimal(raw: string): number | null {
  const value = Number(raw.replace(",", "."));
  return Number.isFinite(value) ? value : null;
}

export function parseAreaM2(text: string): number | null {
  const match = text.match(
    /(\d+(?:[.,]\d+)?)\s*(?:m2|m²|m\^2|sqm|square\s*met(?:er|re)s?)(?![\p{L}])/iu,
  );
  return match?.[1] ? decimal(match[1]) : null;
}

export function parseBeds(text: string): number | null {
  const normalized = normalizeText(text);
  if (/\bstudio\b/u.test(normalized)) return 1;

  const match = normalized.match(
    /(\d+)\s*(?:pn|phong ngu|bedrooms?|br|beds?)\b/iu,
  );
  return match?.[1] ? Number(match[1]) : null;
}

export function parseBaths(text: string): number | null {
  const match = text.match(
    /(\d+(?:[.,]\d+)?)\s*(?:wc|phòng tắm|phong tam|bathrooms?|baths?)(?![\p{L}])/iu,
  );
  return match?.[1] ? decimal(match[1]) : null;
}
