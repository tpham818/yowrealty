import "server-only";

import { getDb, isDatabaseConfigured } from "@/lib/db/client";

import { createAdminRepository, type AdminRepository } from "./db-repository";

/**
 * Lazy dashboard repository.
 *
 * The dashboard is database-only by design (YOW-0013 live before YOW-0015).
 * `isAdminDatabaseReady()` lets pages render a configuration notice instead of
 * throwing when a developer runs the app without `DATABASE_URL`.
 */

let cached: AdminRepository | null = null;

export function isAdminDatabaseReady(): boolean {
  return isDatabaseConfigured();
}

export function getAdminRepository(): AdminRepository {
  if (!isDatabaseConfigured()) {
    throw new Error(
      "The admin dashboard requires DATABASE_URL. Fixture data is read-only.",
    );
  }

  cached ??= createAdminRepository(getDb());

  return cached;
}
