/**
 * Stateless reporter tokens (YOW-0025 prerequisite).
 *
 * Email magic links prove ownership of a reporter identity; the resulting
 * session cookie only carries the reporter id and email. No general public
 * accounts exist, and reports cannot be submitted without this cookie.
 *
 * Pure and framework-free so the signing rules are unit-testable.
 */

import { TRUST_DEFAULTS } from "@/lib/trust/config";

export const REPORTER_COOKIE_NAME = "yow_reporter";
export const REPORTER_COOKIE_NAME_SECURE = "__Host-yow_reporter";
export const REPORTER_SECRET_MIN_LENGTH = 32;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const MAGIC_PREFIX = "rm1";
const SESSION_PREFIX = "rs1";

export interface ReporterSession {
  reporterId: string;
  email: string;
  /** Unix seconds. */
  exp: number;
}

export interface ReporterMagicToken {
  email: string;
  exp: number;
}

export function reporterCookieName(
  isProduction = process.env.NODE_ENV === "production",
): string {
  return isProduction ? REPORTER_COOKIE_NAME_SECURE : REPORTER_COOKIE_NAME;
}

export function isStrongReporterSecret(
  secret: string | undefined | null,
): boolean {
  return (secret?.trim().length ?? 0) >= REPORTER_SECRET_MIN_LENGTH;
}

function base64urlEncode(bytes: Uint8Array): string {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64urlDecode(value: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(value)) return null;

  const padded = value.replace(/-/g, "+").replace(/_/g, "/");

  try {
    const binary = atob(padded.padEnd(Math.ceil(padded.length / 4) * 4, "="));
    const bytes = new Uint8Array(binary.length);

    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }

    return bytes;
  } catch {
    return null;
  }
}

function randomNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return base64urlEncode(bytes);
}

async function importKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

async function sign(secret: string, value: string): Promise<string> {
  const key = await importKey(secret);
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(value),
  );

  return base64urlEncode(new Uint8Array(signature));
}

async function verifySignature(
  secret: string,
  value: string,
  signaturePart: string,
): Promise<boolean> {
  const signature = base64urlDecode(signaturePart);
  if (!signature) return false;

  const key = await importKey(secret);

  try {
    return await crypto.subtle.verify(
      "HMAC",
      key,
      new Uint8Array(signature).buffer,
      encoder.encode(value),
    );
  } catch {
    return false;
  }
}

function unpack<T>(payloadPart: string): T | null {
  const bytes = base64urlDecode(payloadPart);
  if (!bytes) return null;

  try {
    return JSON.parse(decoder.decode(bytes)) as T;
  } catch {
    return null;
  }
}

export async function createReporterMagicToken(
  email: string,
  secret: string,
  now: number = Date.now(),
): Promise<string> {
  const exp =
    Math.floor(now / 1000) + TRUST_DEFAULTS.reporterMagicLinkMinutes * 60;
  const payload = base64urlEncode(
    encoder.encode(JSON.stringify({ email, exp, nonce: randomNonce() })),
  );
  const signed = `${MAGIC_PREFIX}.${payload}`;

  return `${signed}.${await sign(secret, signed)}`;
}

export async function verifyReporterMagicToken(
  token: string | undefined | null,
  secret: string | undefined | null,
  now: number = Date.now(),
): Promise<ReporterMagicToken | null> {
  if (!token || !secret) return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [prefix, payloadPart, signaturePart] = parts;
  if (prefix !== MAGIC_PREFIX || !payloadPart || !signaturePart) return null;
  if (
    !(await verifySignature(secret, `${prefix}.${payloadPart}`, signaturePart))
  ) {
    return null;
  }

  const payload = unpack<{ email?: unknown; exp?: unknown }>(payloadPart);
  if (!payload || typeof payload.email !== "string") return null;
  if (typeof payload.exp !== "number" || payload.exp <= now / 1000) return null;

  return { email: payload.email, exp: payload.exp };
}

export async function createReporterSessionToken(
  input: { reporterId: string; email: string },
  secret: string,
  now: number = Date.now(),
): Promise<string> {
  const exp =
    Math.floor(now / 1000) + TRUST_DEFAULTS.reporterSessionDays * 24 * 60 * 60;
  const payload = base64urlEncode(
    encoder.encode(
      JSON.stringify({
        reporterId: input.reporterId,
        email: input.email,
        exp,
        nonce: randomNonce(),
      }),
    ),
  );
  const signed = `${SESSION_PREFIX}.${payload}`;

  return `${signed}.${await sign(secret, signed)}`;
}

export async function verifyReporterSessionToken(
  token: string | undefined | null,
  secret: string | undefined | null,
  now: number = Date.now(),
): Promise<ReporterSession | null> {
  if (!token || !secret) return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [prefix, payloadPart, signaturePart] = parts;
  if (prefix !== SESSION_PREFIX || !payloadPart || !signaturePart) return null;
  if (
    !(await verifySignature(secret, `${prefix}.${payloadPart}`, signaturePart))
  ) {
    return null;
  }

  const payload = unpack<{
    reporterId?: unknown;
    email?: unknown;
    exp?: unknown;
  }>(payloadPart);

  if (
    !payload ||
    typeof payload.reporterId !== "string" ||
    typeof payload.email !== "string" ||
    typeof payload.exp !== "number" ||
    payload.exp <= now / 1000
  ) {
    return null;
  }

  return {
    reporterId: payload.reporterId,
    email: payload.email,
    exp: payload.exp,
  };
}
