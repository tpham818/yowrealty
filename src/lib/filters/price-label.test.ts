import { describe, expect, it } from "vitest";

import { formatPriceFilterValue } from "./price-label";

describe("formatPriceFilterValue", () => {
  it("compresses a shared Vietnamese unit", () => {
    expect(
      formatPriceFilterValue("sale", 2_000_000_000, 5_000_000_000, "vi"),
    ).toEqual({ mode: "range", text: "2 – 5 tỷ" });
  });

  it("keeps full English dollar labels on both sides", () => {
    expect(
      formatPriceFilterValue("sale", 2_000_000_000, 5_000_000_000, "en"),
    ).toEqual({ mode: "range", text: "$76,923 – $192,308" });
  });

  it("compresses a shared monthly suffix for rent", () => {
    expect(
      formatPriceFilterValue("rent", 20_000_000, 30_000_000, "vi"),
    ).toEqual({ mode: "range", text: "20 – 30 triệu/tháng" });

    expect(
      formatPriceFilterValue("rent", 20_000_000, 30_000_000, "en"),
    ).toEqual({ mode: "range", text: "$769 – $1,154/mo" });
  });

  it("does not compress different units", () => {
    expect(
      formatPriceFilterValue("sale", 500_000_000, 2_000_000_000, "vi"),
    ).toEqual({ mode: "range", text: "500 triệu – 2 tỷ" });
  });

  it("handles one-sided and empty values", () => {
    expect(
      formatPriceFilterValue("sale", 2_000_000_000, undefined, "vi"),
    ).toEqual({ mode: "min", text: "2 tỷ" });
    expect(
      formatPriceFilterValue("sale", undefined, 5_000_000_000, "vi"),
    ).toEqual({ mode: "max", text: "5 tỷ" });
    expect(
      formatPriceFilterValue("sale", undefined, undefined, "vi"),
    ).toBeNull();
  });
});
