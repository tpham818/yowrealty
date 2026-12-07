import { describe, expect, it } from "vitest";

import { parseAreaM2, parseBaths, parseBeds } from "./facts";

describe("fact parsers", () => {
  it("parses area", () => {
    expect(parseAreaM2("Diện tích 50m2")).toBe(50);
    expect(parseAreaM2("50 m²")).toBe(50);
    expect(parseAreaM2("45,5 m2")).toBe(45.5);
    expect(parseAreaM2("2PN")).toBeNull();
  });

  it("parses beds", () => {
    expect(parseBeds("2PN")).toBe(2);
    expect(parseBeds("3 phòng ngủ")).toBe(3);
    expect(parseBeds("2BR apartment")).toBe(2);
    expect(parseBeds("studio")).toBe(1);
  });

  it("parses baths", () => {
    expect(parseBaths("2WC")).toBe(2);
    expect(parseBaths("2 phòng tắm")).toBe(2);
    expect(parseBaths("1.5 bathrooms")).toBe(1.5);
  });
});
