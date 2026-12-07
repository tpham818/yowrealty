"use server";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { routing, type Locale } from "@/i18n/routing";
import { isSameOrigin } from "@/lib/admin/origin";
import { getClientIp } from "@/lib/contact/ip";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { revalidateListings } from "@/lib/listings/revalidate";
import { absoluteUrl } from "@/lib/seo/site";
import {
  destroyReporterSession,
  establishReporterSession,
  getReporterSecret,
  getReporterSession,
  isReporterAuthConfigured,
} from "@/lib/reports/auth";
import { sendReporterMagicLink } from "@/lib/reports/email";
import { safeReportNext } from "@/lib/reports/navigation";
import { consumeReportRateLimit } from "@/lib/reports/rate-limit";
import {
  normalizeReporterEmail,
  submitListingReport,
  upsertReporterByEmail,
} from "@/lib/reports/repository";
import {
  createReporterMagicToken,
  verifyReporterMagicToken,
} from "@/lib/reports/session";
import { createTrustRepository } from "@/lib/trust/repository";

const categories = ["fake", "unavailable", "wrong_info", "duplicate"] as const;

export interface ReportLinkState {
  status: "idle" | "sent" | "error";
  code?: "validation" | "rate" | "unavailable" | "send";
}

export interface SubmitReportState {
  status: "idle" | "ok" | "error";
  code?: "auth" | "validation" | "rate" | "locked" | "hidden" | "notfound";
}

function resolveActionLocale(value: FormDataEntryValue | null): Locale {
  const requested = String(value ?? "");
  return routing.locales.includes(requested as Locale)
    ? (requested as Locale)
    : routing.defaultLocale;
}

export async function requestReportLinkAction(
  _previous: ReportLinkState,
  formData: FormData,
): Promise<ReportLinkState> {
  const locale = resolveActionLocale(formData.get("locale"));
  const email = normalizeReporterEmail(String(formData.get("email") ?? ""));
  const next = safeReportNext(String(formData.get("next") ?? ""), locale);

  if (
    email.length === 0 ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return { status: "error", code: "validation" };
  }

  if (!isDatabaseConfigured() || !isReporterAuthConfigured()) {
    return { status: "error", code: "unavailable" };
  }

  const requestHeaders = await headers();
  const ip = getClientIp(requestHeaders);

  if (
    !consumeReportRateLimit(`link:ip:${ip}`) ||
    !consumeReportRateLimit(`link:email:${email}`)
  ) {
    return { status: "error", code: "rate" };
  }

  const token = await createReporterMagicToken(email, getReporterSecret());
  const url = absoluteUrl(
    `/${locale}/report/verify?token=${encodeURIComponent(token)}&next=${encodeURIComponent(next)}`,
  );

  const sent = await sendReporterMagicLink({
    email,
    url,
    locale,
    requestId: crypto.randomUUID(),
  });

  return sent ? { status: "sent" } : { status: "error", code: "send" };
}

export async function submitReportAction(
  _previous: SubmitReportState,
  formData: FormData,
): Promise<SubmitReportState> {
  const locale = resolveActionLocale(formData.get("locale"));
  const session = await getReporterSession();

  if (!session) return { status: "error", code: "auth" };
  if (!isDatabaseConfigured()) {
    return { status: "error", code: "validation" };
  }

  if (!isSameOrigin(await headers())) {
    return { status: "error", code: "auth" };
  }

  if (!consumeReportRateLimit(`report:${session.reporterId}`)) {
    return { status: "error", code: "rate" };
  }

  const parsed = z
    .object({
      listingId: z.uuid(),
      category: z.enum(categories),
    })
    .safeParse({
      listingId: formData.get("listingId"),
      category: formData.get("category"),
    });

  if (!parsed.success) {
    return { status: "error", code: "validation" };
  }

  const db = getDb();
  const trust = createTrustRepository(db);
  const result = await submitListingReport(db, {
    listingId: parsed.data.listingId,
    reporterId: session.reporterId,
    category: parsed.data.category,
  });

  if (result === "ok" || result === "already") {
    const [listing] = await db
      .select({ slug: schema.listings.slug })
      .from(schema.listings)
      .where(eq(schema.listings.id, parsed.data.listingId))
      .limit(1);

    await trust.recalculateListing(parsed.data.listingId);
    if (listing) await revalidateListings({ slug: listing.slug });
    revalidatePath(`/${locale}/report`);

    return { status: "ok" };
  }

  return { status: "error", code: result };
}

export async function verifyReportLinkToken(token: string): Promise<boolean> {
  if (!isDatabaseConfigured() || !isReporterAuthConfigured()) return false;

  const payload = await verifyReporterMagicToken(token, getReporterSecret());
  if (!payload) return false;

  const reporter = await upsertReporterByEmail(getDb(), payload.email);
  await establishReporterSession({
    reporterId: reporter.id,
    email: reporter.email,
  });

  return true;
}

export async function logoutReporterAction(): Promise<void> {
  await destroyReporterSession();
}
