/**
 * Stateless admin session token (YOW-0015).
 *
 * One shared password, no user or session table. A successful login sets an
 * HMAC-signed cookie carrying only the issue time, expiry and a random nonce.
 * Rotating `ADMIN_SESSION_SECRET` therefore invalidates every existing session.
 *
 * This module is intentionally free of Node built-ins and `server-only`: the
 * proxy verifies the same token at the edge, while Server Actions and route
 * handlers re-check it behind `requireAdmin()`. Middleware is not authorization.
 */

export const ADMIN_SESSION_TTL_SECONDS = 8 * 60 * 60;

/** Minimum length for the HMAC signing secret. `admin:secret` produces 43 chars. */
export const ADMIN_SESSION_SECRET_MIN_LENGTH = 32;

export function isStrongAdminSecret(
  secret: string | undefined | null,
): boolean {
  return (secret?.trim().length ?? 0) >= ADMIN_SESSION_SECRET_MIN_LENGTH;
}

/** 8 hours, matching the token. `__Host-` requires Secure + Path=/ + no Domain. */
export const ADMIN_COOKIE_NAME = "yow_admin";
export const ADMIN_COOKIE_NAME_SECURE = "__Host-yow_admin";

const TOKEN_PREFIX = "v1";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export interface AdminSession {
  /** Issued-at, Unix seconds. */
  iat: number;
  /** Expiry, Unix seconds. */
  exp: number;
  /** Random nonce so two logins in the same second differ. */
  nonce: string;
}

/** Cookie name for the current environment. Tests can override the flag. */
export function adminCookieName(
  isProduction = process.env.NODE_ENV === "production",
): string {
  return isProduction ? ADMIN_COOKIE_NAME_SECURE : ADMIN_COOKIE_NAME;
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
  if (!/^[A-Za-z0-9_-]*$/.test(value)) {
    return null;
  }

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

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

/** Create a signed token for a new login. `now` is injectable for tests. */
export async function createSessionToken(
  secret: string,
  now: number = Date.now(),
): Promise<string> {
  const issuedAt = Math.floor(now / 1000);
  const payload: AdminSession = {
    iat: issuedAt,
    exp: issuedAt + ADMIN_SESSION_TTL_SECONDS,
    nonce: randomNonce(),
  };
  const payloadPart = base64urlEncode(encoder.encode(JSON.stringify(payload)));
  const signedPart = `${TOKEN_PREFIX}.${payloadPart}`;
  const key = await importHmacKey(secret);
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(signedPart),
  );

  return `${signedPart}.${base64urlEncode(new Uint8Array(signature))}`;
}

/**
 * Verify a token's signature and expiry.
 *
 * Uses `crypto.subtle.verify` for a constant-time comparison. Any malformed
 * input, missing secret or expired token returns `null`; callers must never
 * treat a thrown error as authentication.
 */
export async function verifySessionToken(
  token: string | undefined | null,
  secret: string | undefined | null,
  now: number = Date.now(),
): Promise<AdminSession | null> {
  if (!token || !secret) {
    return null;
  }

  const parts = token.split(".");

  if (parts.length !== 3) {
    return null;
  }

  const [prefix, payloadPart, signaturePart] = parts;

  if (prefix !== TOKEN_PREFIX || !payloadPart || !signaturePart) {
    return null;
  }

  const signature = base64urlDecode(signaturePart);

  if (!signature) {
    return null;
  }

  const key = await importHmacKey(secret);

  let valid: boolean;

  // Copy into a fresh ArrayBuffer so the Web Crypto typings accept the buffer
  // regardless of the source Uint8Array's backing store.
  const signatureBuffer = new Uint8Array(signature).buffer;

  try {
    valid = await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBuffer,
      encoder.encode(`${prefix}.${payloadPart}`),
    );
  } catch {
    return null;
  }

  if (!valid) {
    return null;
  }

  const payloadBytes = base64urlDecode(payloadPart);

  if (!payloadBytes) {
    return null;
  }

  let payload: unknown;

  try {
    payload = JSON.parse(decoder.decode(payloadBytes));
  } catch {
    return null;
  }

  if (!payload || typeof payload !== "object") {
    return null;
  }

  const { iat, exp, nonce } = payload as Partial<AdminSession>;

  if (
    typeof iat !== "number" ||
    typeof exp !== "number" ||
    typeof nonce !== "string" ||
    nonce.length === 0 ||
    !Number.isFinite(iat) ||
    !Number.isFinite(exp)
  ) {
    return null;
  }

  const nowSeconds = now / 1000;

  // Tolerate a minute of clock skew into the future, but never accept a token
  // whose whole lifetime is still ahead of us.
  if (iat > nowSeconds + 60) {
    return null;
  }

  if (exp <= nowSeconds || exp <= iat) {
    return null;
  }

  return { iat, exp, nonce };
}
