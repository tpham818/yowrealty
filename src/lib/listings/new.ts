const NEW_LISTING_WINDOW_DAYS = 14;
const DAY_MS = 86_400_000;

/**
 * Fixture dates are anchored to 2026-11-30 (YOW-0004), so badge calculations
 * use the same reference instead of `new Date()`. Cache Components rejects
 * synchronous clock reads during prerender, and a fixed reference also keeps
 * server and client output identical. Pass `now` explicitly once listings come
 * from a live source.
 */
export const LISTING_REFERENCE_DATE = new Date("2026-11-30T00:00:00Z");

/**
 * Whether a listing was added within the last 14 days and should show the
 * "Mới" / "New" badge.
 *
 * `now` is injectable so tests (and a future live data source) stay
 * deterministic. Dates are compared in UTC at midnight, matching the
 * `YYYY-MM-DD` fixtures.
 */
export function isNewListing(
  listedAt: string,
  now: Date = LISTING_REFERENCE_DATE,
): boolean {
  const listed = new Date(`${listedAt}T00:00:00Z`);

  if (Number.isNaN(listed.getTime())) {
    return false;
  }

  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const age = today - listed.getTime();

  return age >= 0 && age <= NEW_LISTING_WINDOW_DAYS * DAY_MS;
}
