import type { Locale } from "@/i18n/routing";
import { fromUsd, toUsd } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { getListingSummary } from "@/lib/listings/summary";
import type { Listing, ListingKind } from "@/types/listing";

/** Roughly how many steps fit across the slider at any price range. */
const SLIDER_STEPS = 200;

const FALLBACK_CEILING: Record<ListingKind, Record<Locale, number>> = {
  sale: {
    vi: 20_000_000_000,
    en: 1_000_000,
  },
  rent: {
    vi: 100_000_000,
    en: 5_000,
  },
};

export function toDisplayPrice(vnd: number, locale: Locale): number {
  return locale === "en" ? toUsd(vnd) : vnd;
}

export function fromDisplayPrice(amount: number, locale: Locale): number {
  return Math.round(locale === "en" ? fromUsd(amount) : amount);
}

/**
 * Round a price up to the next "nice" bound (1, 2, 5 × a power of ten).
 * This keeps the slider useful: 6,000,000 → 10,000,000, while 18,500,000 →
 * 20,000,000 rather than a jump all the way to 100,000,000.
 */
export function nextPriceCeiling(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }

  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude;

  if (normalized <= 1) return magnitude;
  if (normalized <= 2) return 2 * magnitude;
  if (normalized <= 5) return 5 * magnitude;

  return 10 * magnitude;
}

/**
 * The slider's upper bound, calculated in the locale's display currency so
 * English ceilings are clean dollar amounts rather than converted VND values.
 * The bound always sits above the most expensive listing.
 */
export function getPriceCeilingFromMax(
  maxVnd: number,
  locale: Locale,
  kind: ListingKind,
): number {
  if (maxVnd <= 0) {
    return fromDisplayPrice(FALLBACK_CEILING[kind][locale], locale);
  }

  const displayCeiling = nextPriceCeiling(toDisplayPrice(maxVnd, locale));

  return fromDisplayPrice(displayCeiling, locale);
}

export function getPriceCeilingVnd(
  listings: readonly Listing[],
  locale: Locale,
  kind: ListingKind,
): number {
  let maxVnd = 0;

  for (const listing of listings) {
    maxVnd = Math.max(maxVnd, getListingSummary(listing).maxPriceVnd);
  }

  return getPriceCeilingFromMax(maxVnd, locale, kind);
}

/** A locale-sized slider step that yields roughly 200 positions. */
export function getPriceStep(ceilingDisplay: number): number {
  if (!Number.isFinite(ceilingDisplay) || ceilingDisplay <= 0) {
    return 1;
  }

  return Math.max(1, nextPriceCeiling(ceilingDisplay / SLIDER_STEPS));
}

/** Format a display-currency amount with locale grouping. */
export function formatPriceDisplayValue(
  amount: number,
  locale: Locale,
): string {
  return formatNumber(Math.round(amount), locale, { maximumFractionDigits: 0 });
}

/** Slider/input value in the locale's display currency. */
export function formatPriceInputValue(
  vnd: number | undefined,
  locale: Locale,
): string {
  if (vnd === undefined) {
    return "";
  }

  return formatPriceDisplayValue(toDisplayPrice(vnd, locale), locale);
}

function parseEnAmount(raw: string): number | null {
  const match = raw
    .toLowerCase()
    .replace(/[$,\s]/g, "")
    .match(/^(\d+(?:\.\d+)?)(k|m|b|thousand|million|billion)?$/);

  if (!match) {
    return null;
  }

  const amount = Number.parseFloat(match[1] ?? "");
  const suffix = match[2];
  const multiplier =
    suffix === "k" || suffix === "thousand"
      ? 1_000
      : suffix === "m" || suffix === "million"
        ? 1_000_000
        : suffix === "b" || suffix === "billion"
          ? 1_000_000_000
          : 1;

  return Number.isFinite(amount) ? amount * multiplier : null;
}

function parseViAmount(raw: string): number | null {
  const match = raw
    .toLowerCase()
    .replace(/[₫đ\s]/g, "")
    .match(/^(\d[\d.,]*)(tỷ|ty|triệu|trieu|nghìn|nghin|tr|k)?$/);

  if (!match) {
    return null;
  }

  const amount = Number.parseFloat(
    (match[1] ?? "").replace(/\./g, "").replace(",", "."),
  );
  const suffix = match[2];
  const multiplier =
    suffix === "tỷ" || suffix === "ty"
      ? 1_000_000_000
      : suffix === "triệu" || suffix === "trieu" || suffix === "tr"
        ? 1_000_000
        : suffix === "nghìn" || suffix === "nghin" || suffix === "k"
          ? 1_000
          : 1;

  return Number.isFinite(amount) ? amount * multiplier : null;
}

/**
 * Parse a typed price in the locale's display currency. Supports shorthand:
 * `1.5m` / `$1,000,000` in English and `2 tỷ` / `2.000.000.000` in Vietnamese.
 * Returns `null` for empty or invalid input.
 */
export function parsePriceInput(value: string, locale: Locale): number | null {
  const raw = value.trim();

  if (!raw) {
    return null;
  }

  const parsed = locale === "en" ? parseEnAmount(raw) : parseViAmount(raw);

  return parsed !== null && parsed >= 0 ? parsed : null;
}

/** Parse typed display-currency input back to canonical VND. */
export function parsePriceInputToVnd(
  value: string,
  locale: Locale,
): number | null {
  const parsed = parsePriceInput(value, locale);

  return parsed === null ? null : fromDisplayPrice(parsed, locale);
}
