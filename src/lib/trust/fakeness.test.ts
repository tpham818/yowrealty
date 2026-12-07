import { describe, expect, it } from "vitest";

import {
  computeFakeness,
  fakeReportLevel,
  reportsAllowed,
  unavailableReportLevel,
} from "./fakeness";

describe("fakeness meter", () => {
  it("verified real is always green", () => {
    expect(
      computeFakeness({
        reviewStatus: "verified_real",
        posterFlags: [true, true],
        validFakeReports: 50,
      }),
    ).toBe("green");
  });

  it("confirmed fake is red (and hidden by the query layer)", () => {
    expect(
      computeFakeness({
        reviewStatus: "confirmed_fake",
        posterFlags: [],
        validFakeReports: 0,
      }),
    ).toBe("red");
  });

  it("turns red when every distinct poster is fake", () => {
    expect(
      computeFakeness({
        reviewStatus: "unreviewed",
        posterFlags: [true, true],
        validFakeReports: 0,
      }),
    ).toBe("red");
  });

  it("stays green when a single non-fake poster exists", () => {
    expect(
      computeFakeness({
        reviewStatus: "unreviewed",
        posterFlags: [true, false],
        validFakeReports: 0,
      }),
    ).toBe("green");
  });

  it("does not apply the poster rule without posters", () => {
    expect(
      computeFakeness({
        reviewStatus: "unreviewed",
        posterFlags: [],
        validFakeReports: 0,
      }),
    ).toBe("green");
  });

  it("uses report thresholds 1–2 / 3–4 / ≥5", () => {
    expect(fakeReportLevel(0)).toBe("green");
    expect(fakeReportLevel(1)).toBe("orange");
    expect(fakeReportLevel(2)).toBe("orange");
    expect(fakeReportLevel(3)).toBe("dark_orange");
    expect(fakeReportLevel(4)).toBe("dark_orange");
    expect(fakeReportLevel(5)).toBe("red");
    expect(fakeReportLevel(9)).toBe("red");
  });

  it("builds unavailable warnings without a meter", () => {
    expect(unavailableReportLevel(0)).toBe("none");
    expect(unavailableReportLevel(1)).toBe("yellow");
    expect(unavailableReportLevel(2)).toBe("orange");
    expect(unavailableReportLevel(4)).toBe("orange");
    expect(unavailableReportLevel(5)).toBe("red");
  });
});

describe("reporting lock", () => {
  it("only allows reports on unreviewed, unlocked listings", () => {
    expect(
      reportsAllowed({
        reviewStatus: "unreviewed",
        reportsLocked: false,
        mergedIntoId: null,
      }),
    ).toBe(true);
    expect(
      reportsAllowed({
        reviewStatus: "unreviewed",
        reportsLocked: true,
        mergedIntoId: null,
      }),
    ).toBe(false);
    expect(
      reportsAllowed({
        reviewStatus: "verified_real",
        reportsLocked: true,
        mergedIntoId: null,
      }),
    ).toBe(false);
    expect(
      reportsAllowed({
        reviewStatus: "unreviewed",
        reportsLocked: false,
        mergedIntoId: "id",
      }),
    ).toBe(false);
  });
});
