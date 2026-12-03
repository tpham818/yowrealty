import "server-only";

import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";

import { resolveLocalProxyUrl } from "./local-proxy";
import * as schema from "./schema";

export type AppDatabase = NeonHttpDatabase<typeof schema>;

// Local development only: `docker-compose.yml` runs the Neon HTTP proxy in
// front of the local Postgres container. Deployed environments talk to Neon
// directly; `resolveLocalProxyUrl` ignores the value on Vercel even if a local
// env file is accidentally included in the deployment.
const localProxyUrl = resolveLocalProxyUrl();

if (localProxyUrl) {
  neonConfig.fetchEndpoint = localProxyUrl;
}

let database: AppDatabase | null = null;

/** True when the runtime has a pooled Neon connection string. */
export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

/**
 * Lazily create the Neon HTTP client.
 *
 * Reads use the pooled `DATABASE_URL`. Migrations and the seed script use the
 * unpooled `DIRECT_URL` (`drizzle.config.ts` and `scripts/seed.ts`), because
 * DDL and multi-statement transactions are not supported over the HTTP driver.
 *
 * One module-level client is reused for the life of a serverless invocation; it
 * holds no socket, so it does not count against Neon's connection limit.
 */
export function getDb(): AppDatabase {
  if (database) {
    return database;
  }

  const url = process.env.DATABASE_URL?.trim();

  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Configure the pooled Neon connection string " +
        "(migrations and the seed also need DIRECT_URL).",
    );
  }

  database = drizzle(neon(url), { schema });

  return database;
}
