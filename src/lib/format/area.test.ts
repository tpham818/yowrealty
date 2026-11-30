import { describe, expect, it } from "vitest";

import {
  formatArea,
  formatAreaInput,
  formatAreaRange,
  parseAreaToM2,
} from "./area";

describe("formatArea", () => {
  it("renders square metres in Vietnamese", () => {
    expect(formatArea(85, "vi")).toBe("85 m²");
    expect(formatArea(85.5, "vi")).toBe("85,5 m²");
  });

  it("converts to whole square feet in English", () => {
    expect(formatArea(85, "en")).toBe("915 sqft");
    expect(formatArea(120, "en")).toBe("1,292 sqft");
  });

  it("groups large values", () => {
    expect(formatArea(10_000, "en")).toBe("107,639 sqft");
  });
});

describe("formatAreaRange", () => {
  it("uses an en dash and a single unit suffix", () => {
    expect(formatAreaRange(45, 118, "vi")).toBe("45–118 m²");
    expect(formatAreaRange(45, 118, "en")).toBe("484–1,270 sqft");
  });

  it("collapses equal ends", () => {
    expect(formatAreaRange(220, 220, "vi")).toBe("220 m²");
    expect(formatAreaRange(220, 220, "en")).toBe("2,368 sqft");
  });
});

describe("formatAreaInput", () => {
  it("renders unitless locale input values", () => {
    expect(formatAreaInput(85, "vi")).toBe("85");
    expect(formatAreaInput(85.5, "vi")).toBe("85,5");
    expect(formatAreaInput(85, "en")).toBe("915");
    expect(formatAreaInput(undefined, "en")).toBe("");
  });

  it("round-trips through parseAreaToM2 within one m²", () => {
    for (const m2 of [45, 85, 120, 220, 1_200]) {
      const displayed = formatAreaInput(m2, "en");
      const parsed = parseAreaToM2(displayed, "en");

      expect(parsed).not.toBeNull();
      expect(Math.abs((parsed as number) - m2)).toBeLessThanOrEqual(1);
    }
  });

  it("round-trips typed square feet exactly", () => {
    for (const sqft of ["0", "100", "1,000", "2,500"]) {
      const m2 = parseAreaToM2(sqft, "en");

      expect(m2).not.toBeNull();
      expect(formatAreaInput(m2 as number, "en")).toBe(sqft.replace(",", ""));
    }
  });
});

describe("parseAreaToM2", () => {
  it("parses the locale's default unit", () => {
    expect(parseAreaToM2("85", "vi")).toBe(85);
    expect(parseAreaToM2("915", "en")).toBe(85.01);
  });

  it("respects an explicit unit suffix", () => {
    expect(parseAreaToM2("915 sqft", "vi")).toBe(85.01);
    expect(parseAreaToM2("85 m²", "en")).toBe(85);
  });

  it("handles locale-specific grouping and decimal separators", () => {
    expect(parseAreaToM2("1.200", "vi")).toBe(1_200);
    expect(parseAreaToM2("1,200", "en")).toBe(111.48);
    expect(parseAreaToM2("85,5 m²", "vi")).toBe(85.5);
  });

  it("allows zero but rejects other invalid input", () => {
    expect(parseAreaToM2("0", "vi")).toBe(0);
    expect(parseAreaToM2("0", "en")).toBe(0);
    expect(parseAreaToM2("", "vi")).toBeNull();
    expect(parseAreaToM2("abc", "en")).toBeNull();
    expect(parseAreaToM2("-10", "en")).toBeNull();
  });
});
