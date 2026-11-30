import { describe, expect, it } from "vitest";

import {
  getMaxPriceOptions,
  getPriceOptions,
  RENT_PRICE_BUCKETS,
  SALE_PRICE_BUCKETS,
} from "./price-buckets";

describe("price buckets", () => {
  it("keeps canonical VND boundaries", () => {
    expect(SALE_PRICE_BUCKETS[0]).toBe(500_000_000);
    expect(SALE_PRICE_BUCKETS.at(-1)).toBe(50_000_000_000);
    expect(RENT_PRICE_BUCKETS[0]).toBe(3_000_000);
    expect(RENT_PRICE_BUCKETS.at(-1)).toBe(100_000_000);
  });

  it("does not change values between locales", () => {
    const vi = getPriceOptions("sale", "vi").map((option) => option.value);
    const en = getPriceOptions("sale", "en").map((option) => option.value);

    expect(en).toEqual(vi);
  });

  it("localizes labels only", () => {
    const [viFirst] = getPriceOptions("sale", "vi");
    const [enFirst] = getPriceOptions("sale", "en");

    expect(viFirst).toEqual({ value: 500_000_000, label: "500 triệu" });
    expect(enFirst).toEqual({ value: 500_000_000, label: "$19K" });
  });

  it("uses different buckets for rent", () => {
    const rent = getPriceOptions("rent", "vi");
    const sale = getPriceOptions("sale", "vi");

    expect(rent).toHaveLength(RENT_PRICE_BUCKETS.length);
    expect(rent[0]).toEqual({ value: 3_000_000, label: "3 triệu" });
    expect(rent).not.toEqual(sale);
  });

  it("returns ascending boundaries", () => {
    for (const kind of ["sale", "rent"] as const) {
      const values = getPriceOptions(kind, "vi").map((option) => option.value);

      expect(values).toEqual([...values].sort((a, b) => a - b));
    }
  });

  it("filters max options to values strictly above the minimum", () => {
    const options = getMaxPriceOptions("sale", "vi", 2_000_000_000);

    expect(options.every((option) => option.value > 2_000_000_000)).toBe(true);
    expect(options[0]).toEqual({ value: 3_000_000_000, label: "3 tỷ" });
    expect(getMaxPriceOptions("sale", "vi")).toEqual(
      getPriceOptions("sale", "vi"),
    );
  });
});
