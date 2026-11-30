import type { Locale } from "@/i18n/routing";

import { formatNumber } from "./number";

const SQFT_PER_M2 = 10.7639;

function formatAreaValue(m2: number, locale: Locale): string {
  if (locale === "en") {
    return formatNumber(Math.round(m2 * SQFT_PER_M2), "en");
  }

  return formatNumber(m2, "vi", { maximumFractionDigits: 1 });
}

function areaUnit(locale: Locale): string {
  return locale === "en" ? "sqft" : "m²";
}

/** `85 m²` (vi) or `915 sqft` (en, nearest whole square foot). */
export function formatArea(m2: number, locale: Locale): string {
  return `${formatAreaValue(m2, locale)} ${areaUnit(locale)}`;
}

/**
 * Display value for the size inputs (no unit, no grouping). VI shows canonical
 * m²; EN shows whole square feet. Pair with `parseAreaToM2` to round-trip.
 */
export function formatAreaInput(
  m2: number | undefined,
  locale: Locale,
): string {
  if (m2 === undefined) {
    return "";
  }

  const value = locale === "en" ? Math.round(m2 * SQFT_PER_M2) : m2;

  return formatNumber(value, locale, {
    maximumFractionDigits: locale === "en" ? 0 : 1,
    useGrouping: false,
  });
}

/**
 * `45–118 m²` (vi) or `484–1,270 sqft` (en) using an en dash. Falls back to
 * `formatArea` when both ends are equal.
 */
export function formatAreaRange(
  minM2: number,
  maxM2: number,
  locale: Locale,
): string {
  if (minM2 === maxM2) {
    return formatArea(minM2, locale);
  }

  return `${formatAreaValue(minM2, locale)}–${formatAreaValue(
    maxM2,
    locale,
  )} ${areaUnit(locale)}`;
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
 * m². Returns `null` for empty, non-numeric or negative input.
 *
 * Two decimal places are enough to round-trip every whole square-foot value:
 * 100 sqft → 9.29 m² → 100 sqft, instead of 9 m² → 97 sqft.
 */
export function parseAreaToM2(value: string, locale: Locale): number | null {
  const unit = detectUnit(value, locale);
  const parsed = parseLocalizedNumber(value, locale);

  if (parsed === null || parsed < 0) {
    return null;
  }

  const m2 = unit === "sqft" ? parsed / SQFT_PER_M2 : parsed;

  return m2 === 0 ? 0 : Math.round(m2 * 100) / 100;
}
