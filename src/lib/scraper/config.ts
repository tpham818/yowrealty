/**
 * Scraper defaults (YOW-0026).
 *
 * One place for the stop conditions so the Playwright fetch loop, the
 * `launchd` runner and the admin health view agree.
 */
export const SCRAPER_DEFAULTS = {
  /** Normal incremental lookback; a safety net, not a daily target. */
  maxAgeDays: 7,
  /** First run / manual backfill. */
  backfillMaxAgeDays: 30,
  /** New posts collected per group before saving a backlog cursor. */
  maxNewPostsPerRun: 500,
  maxNewPostsBackfill: 2_000,
  /** Five known IDs in a row means the run has caught up. */
  knownPostStreak: 5,
  /** Five scrolls with no new post IDs means the feed is exhausted/stuck. */
  emptyScrollStreak: 5,
  scrollWaitMs: 2_500,
  minDelayMs: 3_000,
  maxDelayMs: 6_000,
  timeBudgetMsPerGroup: 30 * 60 * 1_000,
  totalTimeBudgetMs: 60 * 60 * 1_000,
} as const;

export type ScraperDefaults = typeof SCRAPER_DEFAULTS;
