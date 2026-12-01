import { sql } from "drizzle-orm";

import type { Database } from "@/lib/listings/db-repository";

/**
 * Refresh the materialized summary view after any listing/floor-plan write.
 *
 * Call this before revalidating caches: the public query joins
 * `listing_summary`, so a new or edited listing is invisible until the view is
 * refreshed. Small datasets make a blocking refresh cheap; switch to
 * `refresh materialized view concurrently` once the view is large enough that
 * the lock matters (the unique index on `id` is already in place).
 */
export async function refreshListingSummary(db: Database): Promise<void> {
  await db.execute(sql`refresh materialized view listing_summary`);
}
