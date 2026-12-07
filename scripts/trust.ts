/**
 * Daily trust recompute (YOW-0025).
 *
 * Refreshes district/city completion medians, then availability, fakeness and
 * report counters for every published listing. Run after the scraper:
 *
 *   npm run trust:recompute
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "../src/lib/db/schema";
import { createTrustRepository } from "../src/lib/trust/repository";

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // Optional; scheduled jobs can inject env vars directly.
  }
}

async function main(): Promise<void> {
  const connectionString =
    process.env.DIRECT_URL?.trim() ?? process.env.DATABASE_URL?.trim();

  if (!connectionString) {
    throw new Error("DATABASE_URL or DIRECT_URL must be set.");
  }

  const pool = new Pool({ connectionString, max: 2 });
  const db = drizzle(pool, { schema });
  const trust = createTrustRepository(db);

  try {
    const result = await trust.recalculateAll(new Date());
    console.log(
      `[trust] recomputed ${result.listings} listings and ${result.stats} district/city medians`,
    );
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error("[trust] recompute failed", error);
  process.exitCode = 1;
});
