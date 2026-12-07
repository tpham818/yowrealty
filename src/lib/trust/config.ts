/**
 * YOW-0025 trust constants.
 *
 * These are deliberately code/config rather than user input. The admin Settings
 * page documents them, and the scheduled job reads the same values, so the
 * public meter and the queue cannot drift.
 */

export const TRUST_DEFAULTS = {
  /** Admin-confirmed unavailable hides the listing for this long. */
  suppressionDays: 30,
  /** Seasonal multiplier applied to the district median. */
  lowSeasonMultiplier: 1.3,
  highSeasonMultiplier: 1,
  /** Per-listing slow-mover multiplier bounds. */
  listingMultiplierMin: 1,
  listingMultiplierMax: 5,
  /** A live listing never falls below this score; 0 is admin-only. */
  availabilityFloor: 0.05,
  /** A spell is complete with no repost for this many days. */
  completedSpellDays: 60,
  /** Fallback when neither district nor city medians have a sample. */
  districtMedianFallbackDays: 21,
  /** Minimum completed spells before a district median is trusted. */
  districtMedianMinSample: 3,
  /** How long "confirm available" keeps a listing out of the queue again. */
  availabilitySnoozeDays: 14,
  /** Verified fake reports: 1–2 orange, 3–4 dark orange, ≥5 red. */
  fakeReportOrange: 1,
  fakeReportDarkOrange: 3,
  fakeReportRed: 5,
  /** Unavailable reports: 1 yellow, 2–4 orange, ≥5 red. */
  unavailableReportOrange: 2,
  unavailableReportRed: 5,
  /** Strong duplicate image similarity uses pHash Hamming ≤ 6. */
  dedupeHammingThreshold: 6,
  /** How long a verified reporter login lasts. */
  reporterSessionDays: 30,
  /** Magic-link lifetime. */
  reporterMagicLinkMinutes: 20,
} as const;

export type TrustConfig = {
  readonly [K in keyof typeof TRUST_DEFAULTS]: number;
};

/** Overridable values used by tests and the scheduled job. */
export interface TrustConfigOverrides {
  suppressionDays?: number;
  lowSeasonMultiplier?: number;
  highSeasonMultiplier?: number;
  completedSpellDays?: number;
  districtMedianFallbackDays?: number;
  districtMedianMinSample?: number;
}

export function resolveTrustConfig(
  overrides: TrustConfigOverrides = {},
): TrustConfig {
  return { ...TRUST_DEFAULTS, ...overrides };
}
