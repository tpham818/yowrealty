import { resolveTrustConfig, type TrustConfig } from "./config";

/**
 * Availability and freshness maths (YOW-0025).
 *
 * The live score is a relative 0.05–1.0 scale, not a probability. Zero is
 * reserved for admin-confirmed unavailable, which suppresses the listing.
 */

const DAY_MS = 24 * 60 * 60 * 1_000;

export type Season = "high" | "low";

export interface AvailabilityInput {
  firstSeenAt: Date;
  lastPostedAt: Date;
  now: Date;
  /** District median completion days; the caller applies fallbacks first. */
  districtMedianDays: number;
  /** Defaults to the season containing `now`. */
  season?: Season;
  /** Admin override for E, in days. */
  overrideDays?: number | null;
  config?: TrustConfig;
}

export interface AvailabilityResult {
  season: Season;
  baseExpectedDays: number;
  observedDays: number;
  listingMultiplier: number;
  expectedListedDays: number;
  daysSincePosted: number;
  /** t / E. Can exceed 1; used for the staleness queue priority. */
  ratio: number;
  availabilityScore: number;
  stale: boolean;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** September 1 – December 31 is the low season in Da Nang. */
export function seasonFor(date: Date): Season {
  const month = date.getUTCMonth();
  return month >= 8 && month <= 11 ? "low" : "high";
}

export function seasonalMultiplier(
  season: Season,
  config = resolveTrustConfig(),
): number {
  return season === "low"
    ? config.lowSeasonMultiplier
    : config.highSeasonMultiplier;
}

export function daysBetween(from: Date, to: Date): number {
  return (to.getTime() - from.getTime()) / DAY_MS;
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function availabilityScore(
  daysSincePosted: number,
  expectedListedDays: number,
  config: TrustConfig = resolveTrustConfig(),
): number {
  if (!Number.isFinite(expectedListedDays) || expectedListedDays <= 0) {
    return config.availabilityFloor;
  }

  const remaining = clamp(1 - daysSincePosted / expectedListedDays, 0, 1);

  return round(
    config.availabilityFloor + (1 - config.availabilityFloor) * remaining,
    3,
  );
}

export function computeAvailability(
  input: AvailabilityInput,
): AvailabilityResult {
  const config = input.config ?? resolveTrustConfig();
  const season = input.season ?? seasonFor(input.now);
  const baseExpectedDays =
    Math.max(0.1, input.districtMedianDays) *
    seasonalMultiplier(season, config);

  const observedDays = Math.max(
    0,
    daysBetween(input.firstSeenAt, input.lastPostedAt),
  );
  const listingMultiplier = round(
    clamp(
      observedDays / baseExpectedDays,
      config.listingMultiplierMin,
      config.listingMultiplierMax,
    ),
    2,
  );
  const expectedListedDays =
    input.overrideDays !== null && input.overrideDays !== undefined
      ? Math.max(0.1, input.overrideDays)
      : Math.max(0.1, baseExpectedDays * listingMultiplier);

  const daysSincePosted = Math.max(
    0,
    daysBetween(input.lastPostedAt, input.now),
  );
  const score = availabilityScore(daysSincePosted, expectedListedDays, config);
  const ratio = daysSincePosted / expectedListedDays;

  return {
    season,
    baseExpectedDays: round(baseExpectedDays, 1),
    observedDays: round(observedDays, 1),
    listingMultiplier,
    expectedListedDays: round(expectedListedDays, 1),
    daysSincePosted: round(daysSincePosted, 1),
    ratio: Number.isFinite(ratio) ? round(ratio, 3) : 0,
    availabilityScore: score,
    stale: daysSincePosted > expectedListedDays,
  };
}

/** True when the listing is past its expected duration at `now`. */
export function isStale(
  lastPostedAt: Date,
  expectedListedDays: number | null,
  now: Date,
): boolean {
  if (expectedListedDays === null || expectedListedDays <= 0) {
    return false;
  }

  return daysBetween(lastPostedAt, now) > expectedListedDays;
}

/**
 * Public visibility SQL is mirrored here for tests and deliberate reasoning:
 * a suppression keeps a listing hidden until the cooldown ends, and then only
 * a post created after the cooldown can bring it back.
 */
export function isPubliclyVisible(input: {
  status: string;
  reviewStatus: string;
  mergedIntoId: string | null;
  suppressedUntil: Date | null;
  lastPostedAt: Date | null;
  now: Date;
}): boolean {
  if (input.status !== "published") return false;
  if (input.reviewStatus === "confirmed_fake") return false;
  if (input.mergedIntoId !== null) return false;
  if (input.suppressedUntil === null) return true;
  if (input.suppressedUntil > input.now) return false;

  return (
    input.lastPostedAt !== null && input.lastPostedAt > input.suppressedUntil
  );
}
