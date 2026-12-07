import { describe, expect, it } from "vitest";

import { parsePrice } from "./price";

describe("parsePrice", () => {
  it("parses Vietnamese million shorthand", () => {
    const result = parsePrice("Cho thuê căn hộ 15tr/tháng");
    expect(result).toMatchObject({
      amount: 15_000_000,
      currency: "VND",
      vnd: 15_000_000,
    });
    expect(result?.confidence).toBeGreaterThanOrEqual(0.9);
  });

  it("parses 1ty5 and 4ty5x", () => {
    expect(parsePrice("Giá 1ty5")?.vnd).toBe(1_500_000_000);
    expect(parsePrice("Bán nhà 4ty5x")?.vnd).toBe(4_500_000_000);
    expect(parsePrice("4 tỷ 5")?.vnd).toBe(4_500_000_000);
  });

  it("parses decimal billions", () => {
    expect(parsePrice("3,2 tỷ")?.vnd).toBe(3_200_000_000);
    expect(parsePrice("1,5 tỷ")?.vnd).toBe(1_500_000_000);
  });

  it("parses USD", () => {
    expect(parsePrice("$800/month", { usdRate: 26_000 })).toMatchObject({
      amount: 800,
      currency: "USD",
      vnd: 20_800_000,
    });
    expect(parsePrice("800 USD")?.currency).toBe("USD");
    expect(parsePrice("800$")?.currency).toBe("USD");
  });

  it("parses M shorthand as VND million", () => {
    expect(parsePrice("13.5M")?.vnd).toBe(13_500_000);
  });

  it("parses grouped and suffixed VND", () => {
    expect(parsePrice("15.000.000đ")?.vnd).toBe(15_000_000);
    expect(parsePrice("15,000,000")?.vnd).toBe(15_000_000);
    expect(parsePrice("20tr")?.vnd).toBe(20_000_000);
    expect(parsePrice("2,5tr")?.vnd).toBe(2_500_000);
  });

  it("parses the weak 1xx shorthand", () => {
    const result = parsePrice("Giá 1xx");
    expect(result?.vnd).toBe(100_000_000);
    expect(result?.confidence).toBeLessThan(0.5);
  });

  it("does not treat phones or areas as prices", () => {
    expect(parsePrice("LH 0905 123 456")).toBeNull();
    expect(parsePrice("Diện tích 50m2")).toBeNull();
    expect(parsePrice("2PN, 2WC")).toBeNull();
    expect(parsePrice("1.5 tỷ")).toMatchObject({ vnd: 1_500_000_000 });
  });

  it("picks the monthly rent over a deposit", () => {
    expect(parsePrice("Giá thuê 15tr, cọc 30tr", { kind: "rent" })?.vnd).toBe(
      15_000_000,
    );
  });

  it("picks the total sale price", () => {
    expect(parsePrice("Bán 4ty5x, phí 100tr", { kind: "sale" })?.vnd).toBe(
      4_500_000_000,
    );
  });
});
