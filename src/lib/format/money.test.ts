import { describe, expect, it } from "vitest";

import {
  formatMarkerPrice,
  formatPrice,
  formatPriceRange,
  formatPriceRangeShort,
  formatPriceShort,
  formatRent,
  formatRentRange,
  formatRentRangeShort,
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

  it("formats English prices in full dollars without K or M", () => {
    expect(formatPriceShort(950_000_000, "en")).toBe("$36,538");
    expect(formatPriceShort(1_000_000_000, "en")).toBe("$38,462");
    expect(formatPriceShort(4_200_000_000, "en")).toBe("$161,538");
    expect(formatPriceShort(12_500_000_000, "en")).toBe("$480,769");
    expect(formatPriceShort(31_200_000_000, "en")).toBe("$1,200,000");
  });

  it("keeps English short prices whole-dollar below $1,000", () => {
    expect(formatPriceShort(13_000_000, "en")).toBe("$500");
  });
});

describe("formatMarkerPrice", () => {
  it("keeps Vietnamese prices in triệu and tỷ", () => {
    expect(formatMarkerPrice(4_200_000_000, "vi")).toBe("4,2 tỷ");
    expect(formatMarkerPrice(45_000_000, "vi")).toBe("45 triệu");
  });

  it("abbreviates English map bubbles in K and M", () => {
    expect(formatMarkerPrice(950_000_000, "en")).toBe("$37K");
    expect(formatMarkerPrice(1_000_000_000, "en")).toBe("$38K");
    expect(formatMarkerPrice(4_200_000_000, "en")).toBe("$162K");
    expect(formatMarkerPrice(12_500_000_000, "en")).toBe("$481K");
    expect(formatMarkerPrice(31_200_000_000, "en")).toBe("$1.2M");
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
    expect(formatRentShort(30_000_000, "en")).toBe("$1,154/mo");
    expect(formatRentShort(45_000_000, "en")).toBe("$1,731/mo");
  });
});

describe("formatPriceRange", () => {
  it("joins both ends with an en dash", () => {
    expect(formatPriceRange(2_100_000_000, 4_600_000_000, "vi")).toBe(
      `2.100.000.000${NBSP}₫ – 4.600.000.000${NBSP}₫`,
    );
    expect(formatPriceRange(2_100_000_000, 4_600_000_000, "en")).toBe(
      "$80,769 – $176,923",
    );
  });
});

describe("formatRentRange", () => {
  it("appends one locale-specific rent suffix to the range", () => {
    expect(formatRentRange(6_000_000, 16_000_000, "vi")).toBe(
      `6.000.000${NBSP}₫ – 16.000.000${NBSP}₫/tháng`,
    );
    expect(formatRentRange(6_000_000, 16_000_000, "en")).toBe("$231 – $615/mo");
  });
});

describe("formatPriceRangeShort", () => {
  it("joins compact prices with an en dash", () => {
    expect(formatPriceRangeShort(2_100_000_000, 4_600_000_000, "vi")).toBe(
      "2,1 tỷ – 4,6 tỷ",
    );
    expect(formatPriceRangeShort(2_100_000_000, 4_600_000_000, "en")).toBe(
      "$80,769 – $176,923",
    );
  });
});

describe("formatRentRangeShort", () => {
  it("appends one locale-specific rent suffix to the compact range", () => {
    expect(formatRentRangeShort(6_000_000, 16_000_000, "vi")).toBe(
      "6 triệu – 16 triệu/tháng",
    );
    expect(formatRentRangeShort(6_000_000, 16_000_000, "en")).toBe(
      "$231 – $615/mo",
    );
  });
});
