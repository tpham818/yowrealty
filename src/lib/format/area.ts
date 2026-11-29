import type { Locale } from "@/i18n/routing";

import { formatNumber } from "./number";

const SQFT_PER_M2 = 10.7639;

/** `85 m²` (vi) or `915 sqft` (en, nearest whole square foot). */
export function formatArea(m2: number, locale: Locale): string {
  if (locale === "en") {
    return `${formatNumber(Math.round(m2 * SQFT_PER_M2), "en")} sqft`;
  }

  return `${formatNumber(m2, "vi", { maximumFractionDigits: 1 })} m²`;
}

type AreaUnit = "m2" | "sqft";

function detectUnit(value: string, locale: Locale): AreaUnit {
  const normalized = value.toLowerCase();

  if (/\bsq\s*ft\b|sqft|ft²|ft2/.test(normalized)) {
    return "sqft";
  }

  if (/\bm2\b|m²|sqm|square\s*met/.test(normalized)) {
    return "m2";
  }

  return locale === "en" ? "sqft" : "m2";
}

function parseLocalizedNumber(value: string, locale: Locale): number | null {
  const cleaned = value.replace(/[^\d.,-]/g, "");

  if (!cleaned) {
    return null;
  }

  const normalized =
    locale === "vi"
      ? cleaned.replace(/\./g, "").replace(",", ".")
      : cleaned.replace(/,/g, "");

  const parsed = Number.parseFloat(normalized);

  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Parse a user-entered area (in the locale's display unit) back to canonical
 * m². Returns `null` for empty, non-numeric or non-positive input.
 */
export function parseAreaToM2(value: string, locale: Locale): number | null {
  const unit = detectUnit(value, locale);
  const parsed = parseLocalizedNumber(value, locale);

  if (parsed === null || parsed <= 0) {
    return null;
  }

  return Math.round(unit === "sqft" ? parsed / SQFT_PER_M2 : parsed);
}
