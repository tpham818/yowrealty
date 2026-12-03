// @vitest-environment node

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ADMIN_COOKIE_NAME,
  ADMIN_COOKIE_NAME_SECURE,
  ADMIN_SESSION_SECRET_MIN_LENGTH,
  ADMIN_SESSION_TTL_SECONDS,
  adminCookieName,
  createSessionToken,
  isStrongAdminSecret,
  verifySessionToken,
} from "./session";

const SECRET = "test-session-secret-with-enough-entropy";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("admin session token", () => {
  it("signs and verifies a session with the configured lifetime", async () => {
    const now = Date.UTC(2026, 11, 1, 9, 0, 0);
    const token = await createSessionToken(SECRET, now);
    const session = await verifySessionToken(token, SECRET, now + 1000);

    expect(session).not.toBeNull();
    expect(session!.exp - session!.iat).toBe(ADMIN_SESSION_TTL_SECONDS);
    expect(session?.nonce.length).toBeGreaterThan(10);
  });

  it("rejects a token signed with a different secret", async () => {
    const token = await createSessionToken(SECRET);

    expect(await verifySessionToken(token, "another-secret")).toBeNull();
  });

  it("rejects a tampered payload", async () => {
    const now = Date.now();
    const token = await createSessionToken(SECRET, now);
    const [prefix, payload, signature] = token.split(".");
    const decoded = JSON.parse(
      Buffer.from(payload!, "base64url").toString("utf8"),
    );
    decoded.exp += 60 * 60 * 24 * 365;
    const forged = `${prefix}.${Buffer.from(JSON.stringify(decoded)).toString(
      "base64url",
    )}.${signature}`;

    expect(await verifySessionToken(forged, SECRET, now)).toBeNull();
  });

  it("rejects an expired token", async () => {
    const issued = Date.now() - (ADMIN_SESSION_TTL_SECONDS + 60) * 1000;
    const token = await createSessionToken(SECRET, issued);

    expect(await verifySessionToken(token, SECRET, Date.now())).toBeNull();
  });

  it("rejects malformed and missing tokens", async () => {
    expect(await verifySessionToken(undefined, SECRET)).toBeNull();
    expect(await verifySessionToken("", SECRET)).toBeNull();
    expect(await verifySessionToken("not-a-token", SECRET)).toBeNull();
    expect(await verifySessionToken("v1..", SECRET)).toBeNull();
  });

  it("fails closed without a secret", async () => {
    const token = await createSessionToken(SECRET);

    expect(await verifySessionToken(token, "")).toBeNull();
    expect(await verifySessionToken(token, undefined)).toBeNull();
  });

  it("uses the __Host- cookie name only in production", () => {
    expect(adminCookieName(true)).toBe(ADMIN_COOKIE_NAME_SECURE);
    expect(adminCookieName(false)).toBe(ADMIN_COOKIE_NAME);
  });
});

describe("admin secret strength", () => {
  it("requires at least the documented minimum length", () => {
    expect(
      isStrongAdminSecret("a".repeat(ADMIN_SESSION_SECRET_MIN_LENGTH - 1)),
    ).toBe(false);
    expect(
      isStrongAdminSecret("a".repeat(ADMIN_SESSION_SECRET_MIN_LENGTH)),
    ).toBe(true);
    expect(isStrongAdminSecret("   ")).toBe(false);
    expect(isStrongAdminSecret(undefined)).toBe(false);
  });
});
