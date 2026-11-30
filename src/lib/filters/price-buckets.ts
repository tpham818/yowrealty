import type { Locale } from "@/i18n/routing";
import { formatPriceShort } from "@/lib/format/money";

export type PriceBucketKind = "sale" | "rent";

export interface PriceOption {
  value: number;
  label: string;
}

/** Sale boundaries in canonical VND. Labels are generated per locale. */
export const SALE_PRICE_BUCKETS = [
  500_000_000, 1_000_000_000, 1_500_000_000, 2_000_000_000, 3_000_000_000,
  5_000_000_000, 10_000_000_000, 20_000_000_000, 50_000_000_000,
] as const;

/** Monthly rent boundaries in canonical VND. */
export const RENT_PRICE_BUCKETS = [
  3_000_000, 5_000_000, 10_000_000, 15_000_000, 20_000_000, 30_000_000,
  50_000_000, 100_000_000,
] as const;

export function getPriceOptions(
  kind: PriceBucketKind,
  locale: Locale,
): PriceOption[] {
  const buckets = kind === "rent" ? RENT_PRICE_BUCKETS : SALE_PRICE_BUCKETS;

  return buckets.map((value) => ({
    value,
    label: formatPriceShort(value, locale),
  }));
}

/** Max options must sit strictly above the selected minimum. */
export function getMaxPriceOptions(
  kind: PriceBucketKind,
  locale: Locale,
  minPrice?: number,
): PriceOption[] {
  return getPriceOptions(kind, locale).filter(
    (option) => minPrice === undefined || option.value > minPrice,
  );
}
