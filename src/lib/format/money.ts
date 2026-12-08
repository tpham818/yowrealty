import type { Locale } from "@/i18n/routing";

import { formatNumber } from "./number";

const DEFAULT_VND_PER_USD = 26_000;
const MILLION = 1_000_000;
const BILLION = 1_000_000_000;

function resolveVndPerUsd(): number {
  const configured = Number(process.env.NEXT_PUBLIC_VND_PER_USD);

  return Number.isFinite(configured) && configured > 0
    ? configured
    : DEFAULT_VND_PER_USD;
}

/**
 * Approximate VND → USD rate used for English prices. Configure with
 * `NEXT_PUBLIC_VND_PER_USD`; blank/unset values fall back to 26,000.
 */
export const VND_PER_USD = resolveVndPerUsd();

export function toUsd(vnd: number): number {
  return vnd / VND_PER_USD;
}

export function fromUsd(usd: number): number {
  return usd * VND_PER_USD;
}

const priceFormatters: Record<Locale, Intl.NumberFormat> = {
  vi: new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }),
  en: new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }),
};

function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits;

  return Math.round(value * factor) / factor;
}

function formatDecimal(value: number, locale: Locale): string {
  return formatNumber(roundTo(value, 1), locale, { maximumFractionDigits: 1 });
}

function formatVndShort(vnd: number): string {
  if (vnd >= BILLION) {
    return `${formatDecimal(vnd / BILLION, "vi")} tỷ`;
  }

  if (vnd >= MILLION) {
    const millions = roundTo(vnd / MILLION, 1);

    // 999.96M rounds to 1,000 triệu; show 1 tỷ instead.
    if (millions >= 1_000) {
      return `${formatDecimal(millions / 1_000, "vi")} tỷ`;
    }

    return `${formatNumber(millions, "vi", { maximumFractionDigits: 1 })} triệu`;
  }

  return formatPrice(vnd, "vi");
}

/**
 * USD is shown in full rather than abbreviated (`$161,538`, never `$162K`).
 * VND keeps its compact `tỷ`/`triệu` form because the full figure is unwieldy.
 */
function formatUsd(usd: number): string {
  return `$${formatNumber(Math.round(usd), "en")}`;
}

function formatUsdShort(usd: number): string {
  if (usd >= MILLION) {
    return `$${formatDecimal(usd / MILLION, "en")}M`;
  }

  // Round to $1M rather than the misleading "$1,000K".
  if (usd >= 999_500) {
    return "$1M";
  }

  if (usd >= 1_000) {
    const thousands = usd / 1_000;

    return thousands >= 10
      ? `$${formatNumber(Math.round(thousands), "en")}K`
      : `$${formatDecimal(thousands, "en")}K`;
  }

  return `$${formatNumber(Math.round(usd), "en")}`;
}

/** Full price: `4.200.000.000 ₫` (vi) or `$161,538` (en, approximate). */
export function formatPrice(vnd: number, locale: Locale): string {
  const value = locale === "en" ? toUsd(vnd) : vnd;

  return priceFormatters[locale].format(value);
}

/**
 * Compact price for cards and map pills: `4,2 tỷ` / `850 triệu` (vi) or the
 * full approximate amount `$161,538` (en).
 */
export function formatPriceShort(vnd: number, locale: Locale): string {
  return locale === "vi" ? formatVndShort(vnd) : formatUsd(toUsd(vnd));
}

/**
 * Extra-compact price for map bubbles, where space is tight: `4,2 tỷ` (vi) or
 * `$162K` / `$1.2M` (en, approximate).
 */
export function formatMarkerPrice(vnd: number, locale: Locale): string {
  return locale === "vi" ? formatVndShort(vnd) : formatUsdShort(toUsd(vnd));
}

function rentSuffix(locale: Locale): string {
  return locale === "vi" ? "/tháng" : "/mo";
}

/** `2.100.000.000 ₫ – 4.600.000.000 ₫` (vi) or `$80,769 – $176,923` (en). */
export function formatPriceRange(
  minVnd: number,
  maxVnd: number,
  locale: Locale,
): string {
  return `${formatPrice(minVnd, locale)} – ${formatPrice(maxVnd, locale)}`;
}

/** Monthly rent: appends `/tháng` (vi) or `/mo` (en). */
export function formatRent(vnd: number, locale: Locale): string {
  return `${formatPrice(vnd, locale)}${rentSuffix(locale)}`;
}

/** `6.000.000 ₫ – 16.000.000 ₫/tháng` (vi) or `$231 – $615/mo` (en). */
export function formatRentRange(
  minVnd: number,
  maxVnd: number,
  locale: Locale,
): string {
  return `${formatPriceRange(minVnd, maxVnd, locale)}${rentSuffix(locale)}`;
}

/** Compact monthly rent for cards: `25 triệu/tháng` or `$962/mo`. */
export function formatRentShort(vnd: number, locale: Locale): string {
  return `${formatPriceShort(vnd, locale)}${rentSuffix(locale)}`;
}

/** Compact range: `2,1 tỷ – 4,6 tỷ` (vi) or `$81K – $177K` (en). */
export function formatPriceRangeShort(
  minVnd: number,
  maxVnd: number,
  locale: Locale,
): string {
  return `${formatPriceShort(minVnd, locale)} – ${formatPriceShort(maxVnd, locale)}`;
}

/** Compact rent range: `6 triệu – 16 triệu/tháng` or `$231 – $615/mo`. */
export function formatRentRangeShort(
  minVnd: number,
  maxVnd: number,
  locale: Locale,
): string {
  return `${formatPriceRangeShort(minVnd, maxVnd, locale)}${rentSuffix(locale)}`;
}
