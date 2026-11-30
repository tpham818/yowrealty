import { describe, expect, it } from "vitest";

import { isNewListing } from "./new";

const NOW = new Date("2026-11-30T12:00:00Z");

describe("isNewListing", () => {
  it("marks listings from the last 14 days as new", () => {
    expect(isNewListing("2026-11-30", NOW)).toBe(true);
    expect(isNewListing("2026-11-24", NOW)).toBe(true);
    expect(isNewListing("2026-11-16", NOW)).toBe(true);
  });

  it("rejects older listings", () => {
    expect(isNewListing("2026-11-15", NOW)).toBe(false);
    expect(isNewListing("2026-10-01", NOW)).toBe(false);
  });

  it("rejects future and malformed dates", () => {
    expect(isNewListing("2026-12-01", NOW)).toBe(false);
    expect(isNewListing("not-a-date", NOW)).toBe(false);
  });

  it("defaults to the fixture reference date", () => {
    expect(isNewListing("2026-11-24")).toBe(true);
    expect(isNewListing("2026-11-15")).toBe(false);
  });
});
