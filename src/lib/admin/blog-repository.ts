import "server-only";

import { getDb, isDatabaseConfigured } from "@/lib/db/client";

import {
  createAdminBlogRepository,
  type AdminBlogRepository,
} from "./blog-db-repository";

/**
 * Lazy dashboard repository for blog posts. Mirrors the listings repository:
 * pages can render a configuration notice instead of throwing when the app is
 * started without `DATABASE_URL`.
 */
let cached: AdminBlogRepository | null = null;

export function getAdminBlogRepository(): AdminBlogRepository {
  if (!isDatabaseConfigured()) {
    throw new Error("The admin blog requires DATABASE_URL.");
  }

  cached ??= createAdminBlogRepository(getDb());

  return cached;
}
