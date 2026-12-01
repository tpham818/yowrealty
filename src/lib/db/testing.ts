import { fileURLToPath } from "node:url";

import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

import * as schema from "./schema";

/**
 * In-process Postgres for integration tests.
 *
 * PGlite runs the real migrations (including `unaccent`, `pg_trgm`, the search
 * trigger and the materialized summary view), so parity tests exercise the same
 * SQL as production without requiring a database server in CI.
 */
export async function createTestDatabase() {
  const client = new PGlite({
    extensions: { unaccent, pg_trgm },
  });
  const db = drizzle(client, { schema });
  const migrationsFolder = fileURLToPath(
    new URL("../../../drizzle", import.meta.url),
  );

  await migrate(db, { migrationsFolder });

  return { client, db };
}
