import "server-only";

import { cookies } from "next/headers";

import { TRUST_DEFAULTS } from "@/lib/trust/config";

import {
  createReporterSessionToken,
  isStrongReporterSecret,
  reporterCookieName,
  verifyReporterSessionToken,
  type ReporterSession,
} from "./session";

/** Request-bound reporter authentication (YOW-0025). */

export function getReporterSecret(): string {
  return (
    process.env.REPORTER_SESSION_SECRET?.trim() ||
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    ""
  );
}

export function isReporterAuthConfigured(): boolean {
  return isStrongReporterSecret(getReporterSecret());
}

export async function getReporterSession(): Promise<ReporterSession | null> {
  const store = await cookies();
  const token = store.get(reporterCookieName())?.value;

  return verifyReporterSessionToken(token, getReporterSecret());
}

export async function establishReporterSession(input: {
  reporterId: string;
  email: string;
}): Promise<void> {
  const secret = getReporterSecret();

  if (!isStrongReporterSecret(secret)) {
    throw new Error(
      "REPORTER_SESSION_SECRET (or ADMIN_SESSION_SECRET) must be at least 32 characters.",
    );
  }

  const token = await createReporterSessionToken(input, secret);
  const store = await cookies();

  store.set(reporterCookieName(), token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: TRUST_DEFAULTS.reporterSessionDays * 24 * 60 * 60,
  });
}

export async function destroyReporterSession(): Promise<void> {
  const store = await cookies();
  store.delete(reporterCookieName());
}
