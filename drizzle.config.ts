import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

import { defineConfig } from "drizzle-kit";

// Drizzle Kit loads `.env` itself before this config is evaluated, so filling
// only missing values is not enough: on a developer machine the checked-out
// `.env` would win over `.env.local`. Apply `.env.local` last instead, while
// still respecting values injected explicitly by the caller (the compose
// migrate service and `DIRECT_URL=<target> npm run db:migrate` both rely on
// that). `docs/DEPLOYMENT.md` covers deliberate remote migrations.
function readEnvFile(file: string): Record<string, string | undefined> {
  try {
    return parseEnv(readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}

const dotEnv = readEnvFile(".env");
const dotEnvLocal = readEnvFile(".env.local");

for (const key of new Set([
  ...Object.keys(dotEnv),
  ...Object.keys(dotEnvLocal),
])) {
  const current = process.env[key];
  const base = dotEnv[key];
  const local = dotEnvLocal[key];

  if (local && (!current || current === base)) {
    process.env[key] = local;
  } else if (base && !current) {
    process.env[key] = base;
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
