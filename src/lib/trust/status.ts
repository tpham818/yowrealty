import type { FakenessLevel, UnavailableReportLevel } from "./fakeness";

/**
 * Public trust presentation (YOW-0025).
 *
 * Cards and the detail page speak in words: a posted-age line plus short
 * warning chips. The raw availability score stays admin-only; it only decides
 * whether the "May be gone" chip appears.
 */

/** Availability score at or below this reads as "May be gone". */
export const MAY_BE_GONE_SCORE = 0.3;

/**
 * Never call a still-recent post "May be gone", even if the availability model
 * says it is past its window. Keeps the chip from contradicting the posted-age
 * line while the listing is still New.
 */
export const MAY_BE_GONE_MIN_DAYS = 14;

export type TrustStatusKind =
  "likely_fake" | "reported_fake" | "unavailable" | "may_be_gone";

export type TrustStatusTone = "amber" | "red";

export interface TrustStatusItem {
  kind: TrustStatusKind;
  tone: TrustStatusTone;
  /** Unavailable report count; set only for `unavailable`. */
  count?: number;
}

export interface TrustStatusInput {
  fakeness: FakenessLevel;
  unavailableReports: number;
  unavailableWarning: UnavailableReportLevel;
  availabilityScore: number;
  daysSincePosted: number | null;
  lastPostedAt: string | null;
}

/**
 * Ordered warnings for a listing. Healthy listings return an empty list, so
 * the card stays calm until something is actually wrong.
 *
 * "May be gone" is suppressed when someone already reported the listing
 * unavailable, so a flagged card shows one clear reason instead of two
 * overlapping ambers.
 */
export function trustStatusItems(trust: TrustStatusInput): TrustStatusItem[] {
  const items: TrustStatusItem[] = [];

  if (trust.fakeness === "red") {
    items.push({ kind: "likely_fake", tone: "red" });
  } else if (trust.fakeness === "orange" || trust.fakeness === "dark_orange") {
    items.push({ kind: "reported_fake", tone: "amber" });
  }

  if (trust.unavailableReports > 0) {
    items.push({
      kind: "unavailable",
      tone: trust.unavailableWarning === "red" ? "red" : "amber",
      count: trust.unavailableReports,
    });
  } else if (
    trust.lastPostedAt !== null &&
    trust.daysSincePosted !== null &&
    trust.daysSincePosted >= MAY_BE_GONE_MIN_DAYS &&
    trust.availabilityScore <= MAY_BE_GONE_SCORE
  ) {
    items.push({ kind: "may_be_gone", tone: "amber" });
  }

  return items;
}

export type PostedAge =
  | { unit: "today" }
  | { unit: "yesterday" }
  | { unit: "days"; count: number }
  | { unit: "weeks"; count: number }
  | { unit: "months"; count: number };

/** Buckets whole days since the latest source post into message units. */
export function postedAge(daysSincePosted: number): PostedAge {
  const days = Math.max(0, Math.floor(daysSincePosted));

  if (days === 0) return { unit: "today" };
  if (days === 1) return { unit: "yesterday" };
  if (days < 14) return { unit: "days", count: days };
  if (days < 60) return { unit: "weeks", count: Math.floor(days / 7) };

  return { unit: "months", count: Math.floor(days / 30) };
}
