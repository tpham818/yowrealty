import { describe, expect, it } from "vitest";

import {
  availabilityScore,
  computeAvailability,
  isPubliclyVisible,
  isStale,
  seasonFor,
  seasonalMultiplier,
} from "./availability";
import { resolveTrustConfig } from "./config";

const DAY = 24 * 60 * 60 * 1_000;

function daysAgo(days: number, now = new Date("2026-12-07T00:00:00Z")) {
  return new Date(now.getTime() - days * DAY);
}

function baseInput(overrides: {
  tDays: number;
  firstSeenDaysAgo?: number;
  districtMedianDays?: number;
  now?: Date;
}) {
  const now = overrides.now ?? new Date("2026-12-07T00:00:00Z");
  const lastPostedAt = daysAgo(overrides.tDays, now);
  const firstSeenAt = daysAgo(
    overrides.firstSeenDaysAgo ?? overrides.tDays,
    now,
  );

  return {
    now,
    lastPostedAt,
    firstSeenAt,
    districtMedianDays: overrides.districtMedianDays ?? 21,
  };
}

describe("availability formula", () => {
  it("scores t = 0 at 1.00", () => {
    const result = computeAvailability(baseInput({ tDays: 0 }));

    expect(result.availabilityScore).toBe(1);
    expect(result.stale).toBe(false);
  });

  it("scores half of E at about 0.53", () => {
    const result = computeAvailability(
      baseInput({ tDays: 13.65, districtMedianDays: 21 }),
    );

    expect(result.availabilityScore).toBeCloseTo(0.525, 2);
  });

  it("scores t = E at the 0.05 floor", () => {
    const result = computeAvailability(
      baseInput({ tDays: 27.3, districtMedianDays: 21 }),
    );

    expect(result.availabilityScore).toBe(0.05);
  });

  it("never drops below 0.05 for a live listing past E", () => {
    const result = computeAvailability(
      baseInput({ tDays: 365, districtMedianDays: 21 }),
    );

    expect(result.availabilityScore).toBe(0.05);
    expect(result.stale).toBe(true);
  });

  it("uses the 1.3 low-season multiplier from September to December", () => {
    expect(seasonFor(new Date("2026-09-01T00:00:00Z"))).toBe("low");
    expect(seasonFor(new Date("2026-12-31T00:00:00Z"))).toBe("low");
    expect(seasonFor(new Date("2026-01-01T00:00:00Z"))).toBe("high");
    expect(seasonalMultiplier("low")).toBe(1.3);

    const low = computeAvailability(
      baseInput({ tDays: 0, districtMedianDays: 21 }),
    );

    expect(low.baseExpectedDays).toBe(27.3);
  });

  it("extends E for a slow mover observed listed for 50 days", () => {
    const result = computeAvailability(
      baseInput({ tDays: 25, firstSeenDaysAgo: 75, districtMedianDays: 25 }),
    );

    // observed 50 days / base E 32.5 => multiplier clamp(1.54, 1, 5)
    expect(result.listingMultiplier).toBeCloseTo(1.54, 2);
    expect(result.expectedListedDays).toBeCloseTo(50, 0);
    expect(result.availabilityScore).toBeGreaterThan(0.5);
    expect(result.availabilityScore).toBeLessThan(0.6);
  });

  it("caps the per-listing multiplier at 5", () => {
    const result = computeAvailability(
      baseInput({ tDays: 0, firstSeenDaysAgo: 1_000, districtMedianDays: 21 }),
    );

    expect(result.listingMultiplier).toBe(5);
  });

  it("honours an admin E override", () => {
    const result = computeAvailability({
      ...baseInput({ tDays: 21, districtMedianDays: 21 }),
      overrideDays: 60,
    });

    expect(result.expectedListedDays).toBe(60);
    expect(result.availabilityScore).toBeGreaterThan(0.6);
  });

  it("accepts a custom floor and caps", () => {
    const result = computeAvailability(
      baseInput({ tDays: 50, districtMedianDays: 21 }),
    );

    expect(result.availabilityScore).toBe(0.05);
    expect(availabilityScore(10, 10)).toBe(0.05);
  });
});

describe("staleness", () => {
  it("only queues listings past E", () => {
    const now = new Date("2026-12-07T00:00:00Z");

    expect(isStale(daysAgo(20, now), 21, now)).toBe(false);
    expect(isStale(daysAgo(22, now), 21, now)).toBe(true);
    expect(isStale(daysAgo(22, now), null, now)).toBe(false);
  });
});

describe("public visibility", () => {
  const now = new Date("2026-12-07T00:00:00Z");

  it("requires published, unreviewed-fake, unmerged rows", () => {
    const base = {
      status: "published",
      reviewStatus: "unreviewed",
      mergedIntoId: null,
      suppressedUntil: null,
      lastPostedAt: daysAgo(2, now),
      now,
    };

    expect(isPubliclyVisible(base)).toBe(true);
    expect(isPubliclyVisible({ ...base, status: "draft" })).toBe(false);
    expect(isPubliclyVisible({ ...base, reviewStatus: "confirmed_fake" })).toBe(
      false,
    );
    expect(isPubliclyVisible({ ...base, mergedIntoId: "id" })).toBe(false);
  });

  it("keeps a suppressed listing hidden through the cooldown", () => {
    const suppressedUntil = daysAgo(-10, now);

    expect(
      isPubliclyVisible({
        status: "published",
        reviewStatus: "unreviewed",
        mergedIntoId: null,
        suppressedUntil,
        lastPostedAt: daysAgo(1, now),
        now,
      }),
    ).toBe(false);
  });

  it("does not resurface on old posts after the cooldown", () => {
    const suppressedUntil = daysAgo(10, now);

    expect(
      isPubliclyVisible({
        status: "published",
        reviewStatus: "unreviewed",
        mergedIntoId: null,
        suppressedUntil,
        lastPostedAt: daysAgo(20, now),
        now,
      }),
    ).toBe(false);
  });

  it("resurfaces after a new post later than the cooldown", () => {
    const suppressedUntil = daysAgo(10, now);

    expect(
      isPubliclyVisible({
        status: "published",
        reviewStatus: "unreviewed",
        mergedIntoId: null,
        suppressedUntil,
        lastPostedAt: daysAgo(2, now),
        now,
      }),
    ).toBe(true);
  });

  it("documents the configured defaults", () => {
    const config = resolveTrustConfig();

    expect(config.suppressionDays).toBe(30);
    expect(config.fakeReportRed).toBe(5);
  });
});
