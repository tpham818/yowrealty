// @vitest-environment node

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import * as schema from "@/lib/db/schema";
import { createTestDatabase } from "@/lib/db/testing";

import { createDbBlogSubscriberRepository } from "./subscribers";

let client: Awaited<ReturnType<typeof createTestDatabase>>["client"];
let db: Awaited<ReturnType<typeof createTestDatabase>>["db"];
let repo: ReturnType<typeof createDbBlogSubscriberRepository>;

beforeAll(async () => {
  const testDatabase = await createTestDatabase();

  client = testDatabase.client;
  db = testDatabase.db;
  repo = createDbBlogSubscriberRepository(db);
});

beforeEach(async () => {
  await db.delete(schema.blogSubscribers);
});

afterAll(async () => {
  await client.close();
});

describe("blog subscriber repository", () => {
  it("stores a normalized address and reports it as new", async () => {
    await expect(repo.subscribe("  Visitor@Example.COM ", "en")).resolves.toBe(
      true,
    );

    const rows = await db.select().from(schema.blogSubscribers);

    expect(rows).toHaveLength(1);
    expect(rows[0]?.email).toBe("visitor@example.com");
    expect(rows[0]?.locale).toBe("en");
  });

  it("ignores duplicates instead of failing the request", async () => {
    await repo.subscribe("visitor@example.com", "en");

    await expect(repo.subscribe("VISITOR@example.com", "vi")).resolves.toBe(
      false,
    );

    const rows = await db
      .select()
      .from(schema.blogSubscribers)
      .where(eq(schema.blogSubscribers.email, "visitor@example.com"));

    expect(rows).toHaveLength(1);
    // The first subscription wins; the duplicate does not rewrite the locale.
    expect(rows[0]?.locale).toBe("en");
  });

  it("keeps different addresses as separate rows", async () => {
    await repo.subscribe("one@example.com", "en");
    await repo.subscribe("two@example.com", "vi");

    const rows = await db.select().from(schema.blogSubscribers);

    expect(rows.map((row) => row.email).sort()).toEqual([
      "one@example.com",
      "two@example.com",
    ]);
  });
});
