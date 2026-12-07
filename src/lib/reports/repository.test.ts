// @vitest-environment node

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import * as schema from "@/lib/db/schema";
import { seedDatabase } from "@/lib/db/seed";
import { createTestDatabase } from "@/lib/db/testing";

import {
  reporterReportsForListing,
  submitListingReport,
  upsertReporterByEmail,
} from "./repository";

let client: Awaited<ReturnType<typeof createTestDatabase>>["client"];
let db: Awaited<ReturnType<typeof createTestDatabase>>["db"];

beforeAll(async () => {
  const testDatabase = await createTestDatabase();
  client = testDatabase.client;
  db = testDatabase.db;
  await seedDatabase(db, { reset: true });
});

afterAll(async () => {
  await client.close();
});

async function firstListing() {
  const [row] = await db.select().from(schema.listings).limit(1);
  if (!row) throw new Error("Seed produced no listing.");
  return row;
}

describe("listing reports", () => {
  it("normalizes the reporter and prevents repeats per category", async () => {
    const listing = await firstListing();
    const reporter = await upsertReporterByEmail(db, "  Verified@Example.COM ");

    expect(reporter.email).toBe("verified@example.com");

    await expect(
      submitListingReport(db, {
        listingId: listing.id,
        reporterId: reporter.id,
        category: "fake",
      }),
    ).resolves.toBe("ok");

    await expect(
      submitListingReport(db, {
        listingId: listing.id,
        reporterId: reporter.id,
        category: "fake",
      }),
    ).resolves.toBe("already");

    await expect(
      reporterReportsForListing(db, listing.id, reporter.id),
    ).resolves.toEqual(["fake"]);

    // The same reporter may still report a different category.
    await expect(
      submitListingReport(db, {
        listingId: listing.id,
        reporterId: reporter.id,
        category: "unavailable",
      }),
    ).resolves.toBe("ok");
  });

  it("refuses reports on locked or hidden listings", async () => {
    const listing = await firstListing();
    const reporter = await upsertReporterByEmail(db, "locked@example.com");

    await db
      .update(schema.listings)
      .set({ reviewStatus: "verified_real", reportsLocked: true })
      .where(eq(schema.listings.id, listing.id));

    await expect(
      submitListingReport(db, {
        listingId: listing.id,
        reporterId: reporter.id,
        category: "fake",
      }),
    ).resolves.toBe("locked");

    await db
      .update(schema.listings)
      .set({
        reviewStatus: "unreviewed",
        reportsLocked: false,
        suppressedUntil: new Date(Date.now() + 86_400_000),
        lastPostedAt: new Date(),
      })
      .where(eq(schema.listings.id, listing.id));

    await expect(
      submitListingReport(db, {
        listingId: listing.id,
        reporterId: reporter.id,
        category: "fake",
      }),
    ).resolves.toBe("hidden");
  });
});
