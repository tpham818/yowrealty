import { describe, expect, it } from "vitest";

import {
  formatPrice,
  formatPriceShort,
  formatRent,
  formatRentShort,
  fromUsd,
  toUsd,
  VND_PER_USD,
} from "./money";

const NBSP = "\u00a0";

describe("VND_PER_USD", () => {
  it("defaults to 26,000 when no rate is configured", () => {
    expect(VND_PER_USD).toBe(26_000);
  });

  it("converts between VND and USD", () => {
    expect(toUsd(26_000_000)).toBe(1_000);
    expect(fromUsd(1_000)).toBe(26_000_000);
  });
});

describe("formatPrice", () => {
  it("renders full VND in Vietnamese", () => {
    expect(formatPrice(4_200_000_000, "vi")).toBe(`4.200.000.000${NBSP}₫`);
  });

  it("renders approximate USD in English", () => {
    expect(formatPrice(4_200_000_000, "en")).toBe("$161,538");
  });

  it("rounds USD to whole dollars", () => {
    expect(formatPrice(1_234_567, "en")).toBe("$47");
  });
});

describe("formatPriceShort", () => {
  it("formats Vietnamese prices in triệu and tỷ", () => {
    expect(formatPriceShort(950_000_000, "vi")).toBe("950 triệu");
    expect(formatPriceShort(1_000_000_000, "vi")).toBe("1 tỷ");
    expect(formatPriceShort(4_200_000_000, "vi")).toBe("4,2 tỷ");
    expect(formatPriceShort(12_500_000_000, "vi")).toBe("12,5 tỷ");
    expect(formatPriceShort(45_000_000, "vi")).toBe("45 triệu");
    expect(formatPriceShort(3_500_000, "vi")).toBe("3,5 triệu");
  });

  it("never rounds a billion VND down to 0 tỷ", () => {
    expect(formatPriceShort(1_000_000_000, "vi")).not.toContain("0 tỷ");
    expect(formatPriceShort(1_040_000_000, "vi")).toBe("1 tỷ");
  });

  it("rolls 999.x triệu up to tỷ", () => {
    expect(formatPriceShort(999_999_999, "vi")).toBe("1 tỷ");
  });

  it("falls back to the full price below one million VND", () => {
    expect(formatPriceShort(999_000, "vi")).toBe(`999.000${NBSP}₫`);
  });

  it("formats English prices in K and M", () => {
    expect(formatPriceShort(950_000_000, "en")).toBe("$37K");
    expect(formatPriceShort(1_000_000_000, "en")).toBe("$38K");
    expect(formatPriceShort(4_200_000_000, "en")).toBe("$162K");
    expect(formatPriceShort(12_500_000_000, "en")).toBe("$481K");
    expect(formatPriceShort(31_200_000_000, "en")).toBe("$1.2M");
  });

  it("keeps English short prices whole-dollar below $1,000", () => {
    expect(formatPriceShort(13_000_000, "en")).toBe("$500");
  });
});

describe("formatRent", () => {
  it("appends the locale-specific rent suffix", () => {
    expect(formatRent(45_000_000, "vi")).toBe(`45.000.000${NBSP}₫/tháng`);
    expect(formatRent(45_000_000, "en")).toBe("$1,731/mo");
  });
});

describe("formatRentShort", () => {
  it("formats compact rent with the locale-specific suffix", () => {
    expect(formatRentShort(25_000_000, "vi")).toBe("25 triệu/tháng");
    expect(formatRentShort(25_000_000, "en")).toBe("$962/mo");
    expect(formatRentShort(30_000_000, "en")).toBe("$1.2K/mo");
    expect(formatRentShort(45_000_000, "en")).toBe("$1.7K/mo");
  });
});
