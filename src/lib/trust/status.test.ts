import { describe, expect, it } from "vitest";

import { postedAge, trustStatusItems } from "./status";

const HEALTHY = {
  fakeness: "green" as const,
  unavailableReports: 0,
  unavailableWarning: "none" as const,
  availabilityScore: 0.8,
  daysSincePosted: 3,
  lastPostedAt: "2026-11-27T00:00:00.000Z",
};

describe("trustStatusItems", () => {
  it("returns no warnings for a healthy listing", () => {
    expect(trustStatusItems(HEALTHY)).toEqual([]);
  });

  it("flags orange and dark orange as reported fake", () => {
    expect(trustStatusItems({ ...HEALTHY, fakeness: "orange" })).toEqual([
      { kind: "reported_fake", tone: "amber" },
    ]);
    expect(trustStatusItems({ ...HEALTHY, fakeness: "dark_orange" })).toEqual([
      { kind: "reported_fake", tone: "amber" },
    ]);
  });

  it("flags red as likely fake", () => {
    expect(trustStatusItems({ ...HEALTHY, fakeness: "red" })).toEqual([
      { kind: "likely_fake", tone: "red" },
    ]);
  });

  it("includes the unavailable report count and tone", () => {
    expect(
      trustStatusItems({
        ...HEALTHY,
        unavailableReports: 2,
        unavailableWarning: "orange",
      }),
    ).toEqual([{ kind: "unavailable", tone: "amber", count: 2 }]);

    expect(
      trustStatusItems({
        ...HEALTHY,
        unavailableReports: 3,
        unavailableWarning: "red",
      }),
    ).toEqual([{ kind: "unavailable", tone: "red", count: 3 }]);
  });

  it("only says may be gone when nothing was reported unavailable", () => {
    expect(
      trustStatusItems({
        ...HEALTHY,
        availabilityScore: 0.2,
        daysSincePosted: 30,
      }),
    ).toEqual([{ kind: "may_be_gone", tone: "amber" }]);

    expect(
      trustStatusItems({
        ...HEALTHY,
        availabilityScore: 0.2,
        daysSincePosted: 30,
        unavailableReports: 1,
      }),
    ).toEqual([{ kind: "unavailable", tone: "amber", count: 1 }]);
  });

  it("never calls a still-recent post may be gone", () => {
    expect(
      trustStatusItems({
        ...HEALTHY,
        availabilityScore: 0.1,
        daysSincePosted: 11,
      }),
    ).toEqual([]);
  });

  it("does not flag a manual listing with no source post", () => {
    expect(
      trustStatusItems({
        ...HEALTHY,
        availabilityScore: 0.05,
        daysSincePosted: null,
        lastPostedAt: null,
      }),
    ).toEqual([]);
  });
});

describe("postedAge", () => {
  it("buckets days into message units", () => {
    expect(postedAge(0)).toEqual({ unit: "today" });
    expect(postedAge(1)).toEqual({ unit: "yesterday" });
    expect(postedAge(3)).toEqual({ unit: "days", count: 3 });
    expect(postedAge(13)).toEqual({ unit: "days", count: 13 });
    expect(postedAge(14)).toEqual({ unit: "weeks", count: 2 });
    expect(postedAge(59)).toEqual({ unit: "weeks", count: 8 });
    expect(postedAge(60)).toEqual({ unit: "months", count: 2 });
  });
});
