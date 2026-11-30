import { describe, expect, it } from "vitest";

import { fromUsd } from "@/lib/format/money";
import { RENT_LISTINGS } from "@/lib/data/rent";
import { SALE_LISTINGS } from "@/lib/data/sale";

import {
  formatPriceInputValue,
  getPriceCeilingVnd,
  getPriceStep,
  nextPriceCeiling,
  parsePriceInput,
  parsePriceInputToVnd,
} from "./price-range";

describe("price range", () => {
  it("rounds up to the next nice price bound", () => {
    expect(nextPriceCeiling(6_000_000)).toBe(10_000_000);
    expect(nextPriceCeiling(18_500_000)).toBe(20_000_000);
    expect(nextPriceCeiling(80_000_000)).toBe(100_000_000);
    expect(nextPriceCeiling(10_000_000)).toBe(10_000_000);
  });

  it("derives a locale-appropriate ceiling above the listings", () => {
    expect(getPriceCeilingVnd(SALE_LISTINGS, "vi", "sale")).toBe(
      20_000_000_000,
    );
    expect(getPriceCeilingVnd(SALE_LISTINGS, "en", "sale")).toBe(
      fromUsd(1_000_000),
    );
    expect(getPriceCeilingVnd(RENT_LISTINGS, "vi", "rent")).toBe(100_000_000);
    expect(getPriceCeilingVnd(RENT_LISTINGS, "en", "rent")).toBe(
      fromUsd(5_000),
    );
  });

  it("falls back to a clean ceiling when there are no listings", () => {
    expect(getPriceCeilingVnd([], "vi", "sale")).toBe(20_000_000_000);
    expect(getPriceCeilingVnd([], "en", "rent")).toBe(fromUsd(5_000));
  });

  it("uses a readable slider step", () => {
    expect(getPriceStep(1_000_000)).toBe(5_000);
    expect(getPriceStep(20_000_000_000)).toBe(100_000_000);
  });

  it("parses English typed prices and shorthand", () => {
    expect(parsePriceInput("100,000", "en")).toBe(100_000);
    expect(parsePriceInput("$1.5m", "en")).toBe(1_500_000);
    expect(parsePriceInputToVnd("250000", "en")).toBe(fromUsd(250_000));
    expect(parsePriceInput("", "en")).toBeNull();
    expect(parsePriceInput("abc", "en")).toBeNull();
  });

  it("parses Vietnamese typed prices and shorthand", () => {
    expect(parsePriceInput("2.000.000.000", "vi")).toBe(2_000_000_000);
    expect(parsePriceInput("2 tỷ", "vi")).toBe(2_000_000_000);
    expect(parsePriceInput("500 triệu", "vi")).toBe(500_000_000);
    expect(parsePriceInputToVnd("2000000000", "vi")).toBe(2_000_000_000);
    expect(parsePriceInput("-1", "vi")).toBeNull();
  });

  it("formats input values in the display currency", () => {
    expect(formatPriceInputValue(2_600_000_000, "en")).toBe("100,000");
    expect(formatPriceInputValue(2_000_000_000, "vi")).toBe("2.000.000.000");
    expect(formatPriceInputValue(undefined, "en")).toBe("");
  });
});
