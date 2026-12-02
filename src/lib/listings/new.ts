const NEW_LISTING_WINDOW_DAYS = 14;
const DAY_MS = 86_400_000;

/**
 * Whether a listing was added within the last 14 days and should show the
 * "Mới" / "New" badge.
 *
 * `now` is required because Cache Components rejects an uncached clock read
 * during prerender. Server callers pass the value from `getListingsNow()`
 * (`@/lib/listings/queries`); client components receive it as a prop.
 */
export function isNewListing(listedAt: string, now: Date): boolean {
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
