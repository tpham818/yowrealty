import { describe, expect, it } from "vitest";

import { parsePhone, parsePhones } from "./phone";

describe("parsePhone", () => {
  it.each([
    "0905 123 456",
    "0905.123.456",
    "0905-123-456",
    "+84 905 123 456",
    "+84905123456",
    "84 905 123 456",
    "0905123456",
  ])("normalizes %s", (input) => {
    expect(parsePhone(input)).toMatchObject({
      e164: "+84905123456",
      local: "0905123456",
    });
  });

  it("finds multiple numbers", () => {
    const numbers = parsePhones("LH 0905 123 456 hoặc Zalo 0912 345 678");
    expect(numbers.map((number) => number.local)).toEqual([
      "0905123456",
      "0912345678",
    ]);
  });

  it("ignores prices and short numbers", () => {
    expect(parsePhone("Giá 15.000.000")).toBeNull();
    expect(parsePhone("Diện tích 50m2")).toBeNull();
  });
});
