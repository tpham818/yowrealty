import { defineConfig } from "drizzle-kit";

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
      process.env.DIRECT_URL ??
      process.env.DATABASE_URL ??
      "postgres://localhost:5432/yowrealty",
  },
  strict: true,
  verbose: true,
});
