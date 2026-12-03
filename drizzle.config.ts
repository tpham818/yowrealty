import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

import { defineConfig } from "drizzle-kit";

// Drizzle Kit loads `.env` itself, but the project keeps the local connection
// strings in `.env.local`. Load that first and fill only missing/empty values,
// so `db:migrate` cannot silently fall back to a remote `DATABASE_URL`.
for (const file of [".env.local", ".env"]) {
  try {
    const parsed = parseEnv(readFileSync(file, "utf8"));

    for (const [key, value] of Object.entries(parsed)) {
      if (value && !process.env[key]) {
        process.env[key] = value;
      }
    }
  } catch {
    // Optional; CI/deployed environments inject variables directly.
  }
}

/**
 * Drizzle Kit configuration.
 *
 * Migrations use the direct (unpooled) Neon connection string. Runtime reads
 * use the pooled `DATABASE_URL`; see `src/lib/db/client.ts`.
 */
export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url:
      process.env.DIRECT_URL?.trim() ||
      process.env.DATABASE_URL?.trim() ||
      "postgres://localhost:5432/yowrealty",
  },
  strict: true,
  verbose: true,
});
