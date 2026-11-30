import type { Locale } from "@/i18n/routing";
import { formatPriceShort, formatRentShort } from "@/lib/format/money";
import type { ListingKind } from "@/types/listing";

export type PriceFilterValue = {
  mode: "range" | "min" | "max";
  text: string;
};

function formatBound(value: number, kind: ListingKind, locale: Locale): string {
  return kind === "rent"
    ? formatRentShort(value, locale)
    : formatPriceShort(value, locale);
}

/** Split "2 tỷ" into ["2", " tỷ"] and "$769/mo" into ["$769", "/mo"]. */
function splitUnit(label: string): [string, string] | null {
  const match = label.match(/^(.*?)(\s[^\s]+|\/[^\s]+)$/);

  return match ? [match[1] ?? label, match[2] ?? ""] : null;
}

/**
 * Compact price trigger copy. A shared unit is shown once:
 * `2 – 5 tỷ`, `20 – 30 triệu/tháng`, `$769 – $1,154/mo`.
 */
export function formatPriceFilterValue(
  kind: ListingKind,
  minPrice: number | undefined,
  maxPrice: number | undefined,
  locale: Locale,
): PriceFilterValue | null {
  if (minPrice === undefined && maxPrice === undefined) {
    return null;
  }

  if (minPrice !== undefined && maxPrice !== undefined) {
    const minLabel = formatBound(minPrice, kind, locale);
    const maxLabel = formatBound(maxPrice, kind, locale);
    const minParts = splitUnit(minLabel);
    const maxParts = splitUnit(maxLabel);

    if (minParts && maxParts && minParts[1] === maxParts[1]) {
      return {
        mode: "range",
        text: `${minParts[0]} – ${maxParts[0]}${maxParts[1]}`,
      };
    }

    return { mode: "range", text: `${minLabel} – ${maxLabel}` };
  }

  if (minPrice !== undefined) {
    return { mode: "min", text: formatBound(minPrice, kind, locale) };
  }

  return {
    mode: "max",
    text: formatBound(maxPrice as number, kind, locale),
  };
}
