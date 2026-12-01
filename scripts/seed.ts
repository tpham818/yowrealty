/**
 * Convert the listing fixtures into the configured Postgres database.
 *
 *   npm run db:seed          # upsert (safe to re-run)
 *   npm run db:seed:reset    # delete listings/districts first (local only)
 *
 * Uses the direct/unpooled connection because the seed performs many
 * dependent writes; the app's runtime reads stay on the pooled HTTP driver.
 */
import { neonConfig, Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";

import { assertResetAllowed, seedDatabase } from "../src/lib/db/seed";
import * as schema from "../src/lib/db/schema";

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // Optional; CI injects env vars directly.
  }
}

if (typeof WebSocket !== "undefined") {
  neonConfig.webSocketConstructor = WebSocket;
}

const reset = process.argv.includes("--reset");
assertResetAllowed(reset);

const connectionString =
  process.env.DIRECT_URL?.trim() ?? process.env.DATABASE_URL?.trim();

if (!connectionString) {
  console.error("DATABASE_URL or DIRECT_URL must be set to seed the database.");
  process.exit(1);
}

async function main(): Promise<void> {
  const pool = new Pool({ connectionString });
  const db = drizzle(pool, { schema });

  try {
    const result = await seedDatabase(db, { reset });

    console.log(
      `Seeded ${result.listings} listings and ${result.districts} districts.`,
    );
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
