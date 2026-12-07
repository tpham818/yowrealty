import { resolveTrustConfig, type TrustConfig } from "./config";

/** Listing-level fakeness meter (YOW-0025). Never exposes poster identity. */

export type ReviewStatus = "unreviewed" | "verified_real" | "confirmed_fake";

export type FakenessLevel = "green" | "orange" | "dark_orange" | "red";

export type UnavailableReportLevel = "none" | "yellow" | "orange" | "red";

export interface FakenessInput {
  reviewStatus: ReviewStatus;
  /**
   * One entry per distinct poster with a post on this listing, in any order.
   * Empty when the listing has no source posts (manual listings).
   */
  posterFlags: readonly boolean[];
  validFakeReports: number;
  config?: TrustConfig;
}

/**
 * Fakeness precedence:
 * verified_real → green; confirmed_fake → red (and hidden); every poster fake
 * → red; otherwise the verified report thresholds.
 *
 * A single non-fake poster prevents the poster rule from turning a listing red.
 */
export function computeFakeness(input: FakenessInput): FakenessLevel {
  if (input.reviewStatus === "verified_real") return "green";
  if (input.reviewStatus === "confirmed_fake") return "red";

  if (input.posterFlags.length > 0 && input.posterFlags.every(Boolean)) {
    return "red";
  }

  return fakeReportLevel(input.validFakeReports, input.config);
}

export function fakeReportLevel(
  count: number,
  config: TrustConfig = resolveTrustConfig(),
): FakenessLevel {
  if (count >= config.fakeReportRed) return "red";
  if (count >= config.fakeReportDarkOrange) return "dark_orange";
  if (count >= config.fakeReportOrange) return "orange";

  return "green";
}

export function unavailableReportLevel(
  count: number,
  config: TrustConfig = resolveTrustConfig(),
): UnavailableReportLevel {
  if (count >= config.unavailableReportRed) return "red";
  if (count >= config.unavailableReportOrange) return "orange";
  if (count >= 1) return "yellow";

  return "none";
}

/** Reports are usable only while the listing is unreviewed. */
export function reportsAllowed(input: {
  reviewStatus: ReviewStatus;
  reportsLocked: boolean;
  mergedIntoId: string | null;
}): boolean {
  return (
    input.reviewStatus === "unreviewed" &&
    !input.reportsLocked &&
    input.mergedIntoId === null
  );
}
