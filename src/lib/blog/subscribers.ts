import "server-only";

import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

import type { Locale } from "@/i18n/routing";
import { getDb } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";

import { normalizeSubscriberEmail } from "./email";

/**
 * Newsletter subscriber repository.
 *
 * The repository is pure so integration tests can run it against PGlite; the
 * exported function below wraps it with the app's configured Neon client.
 */
export type SubscriberDatabase = PgDatabase<PgQueryResultHKT, typeof schema>;

const SUBSCRIBERS = schema.blogSubscribers;

export function createDbBlogSubscriberRepository(db: SubscriberDatabase) {
  /**
   * Store a normalized address. Duplicate emails are ignored by the unique
   * index instead of failing the request; `false` means it was already there.
   */
  async function subscribe(email: string, locale: Locale): Promise<boolean> {
    const rows = await db
      .insert(SUBSCRIBERS)
      .values({ email: normalizeSubscriberEmail(email), locale })
      .onConflictDoNothing({ target: SUBSCRIBERS.email })
      .returning({ id: SUBSCRIBERS.id });

    return rows.length > 0;
  }

  return { subscribe };
}

export type DbBlogSubscriberRepository = ReturnType<
  typeof createDbBlogSubscriberRepository
>;

let cachedRepository: DbBlogSubscriberRepository | null = null;

function databaseRepository(): DbBlogSubscriberRepository {
  cachedRepository ??= createDbBlogSubscriberRepository(getDb());

  return cachedRepository;
}

/** Returns true when the email was new, false when it was already stored. */
export async function subscribeBlogSubscriber(
  email: string,
  locale: Locale,
): Promise<boolean> {
  return databaseRepository().subscribe(email, locale);
}
