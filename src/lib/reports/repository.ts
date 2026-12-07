import { and, eq } from "drizzle-orm";

import * as schema from "@/lib/db/schema";
import type { Database } from "@/lib/listings/db-repository";
import { reportsAllowed } from "@/lib/trust/fakeness";
import { isListingPubliclyVisible } from "@/lib/trust/visibility";

import type { DuplicateCategory } from "@/lib/trust/repository";

/**
 * Reporter identity and listing-report writes (YOW-0025).
 *
 * The reporter id always comes from a verified session; callers must never
 * accept it from form data.
 */

const REPORTERS = schema.reporters;
const REPORTS = schema.listingReports;
const LISTINGS = schema.listings;

export function normalizeReporterEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function upsertReporterByEmail(
  db: Database,
  email: string,
  now: Date = new Date(),
) {
  const normalized = normalizeReporterEmail(email);

  const [row] = await db
    .insert(REPORTERS)
    .values({ email: normalized, verifiedAt: now })
    .onConflictDoUpdate({
      target: REPORTERS.email,
      set: { verifiedAt: now, updatedAt: now },
    })
    .returning();

  if (!row) throw new Error("Could not create or update the reporter.");

  return row;
}

export type SubmitReportStatus =
  "ok" | "already" | "locked" | "hidden" | "notfound";

export async function submitListingReport(
  db: Database,
  input: {
    listingId: string;
    reporterId: string;
    category: DuplicateCategory;
    now?: Date;
  },
): Promise<SubmitReportStatus> {
  const now = input.now ?? new Date();
  const [listing] = await db
    .select()
    .from(LISTINGS)
    .where(eq(LISTINGS.id, input.listingId))
    .limit(1);

  if (!listing) return "notfound";

  if (
    !isListingPubliclyVisible(
      {
        status: listing.status,
        reviewStatus: listing.reviewStatus,
        mergedIntoId: listing.mergedIntoId,
        suppressedUntil: listing.suppressedUntil,
        lastPostedAt: listing.lastPostedAt,
      },
      now,
    )
  ) {
    return "hidden";
  }

  if (
    !reportsAllowed({
      reviewStatus: listing.reviewStatus as
        "unreviewed" | "verified_real" | "confirmed_fake",
      reportsLocked: listing.reportsLocked,
      mergedIntoId: listing.mergedIntoId,
    })
  ) {
    return "locked";
  }

  const [inserted] = await db
    .insert(REPORTS)
    .values({
      listingId: input.listingId,
      reporterId: input.reporterId,
      category: input.category,
    })
    .onConflictDoNothing()
    .returning({ id: REPORTS.id });

  return inserted ? "ok" : "already";
}

export async function reporterReportsForListing(
  db: Database,
  listingId: string,
  reporterId: string,
): Promise<string[]> {
  const rows = await db
    .select({ category: REPORTS.category })
    .from(REPORTS)
    .where(
      and(eq(REPORTS.listingId, listingId), eq(REPORTS.reporterId, reporterId)),
    );

  return rows.map((row) => row.category);
}
