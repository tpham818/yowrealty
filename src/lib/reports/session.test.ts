import { describe, expect, it } from "vitest";

import {
  createReporterMagicToken,
  createReporterSessionToken,
  verifyReporterMagicToken,
  verifyReporterSessionToken,
} from "./session";

const SECRET = "test-secret-that-is-at-least-thirty-two-characters";

describe("reporter magic tokens", () => {
  it("round-trips an email until expiry", async () => {
    const now = Date.parse("2026-12-07T00:00:00Z");
    const token = await createReporterMagicToken("a@example.com", SECRET, now);

    await expect(
      verifyReporterMagicToken(token, SECRET, now + 1_000),
    ).resolves.toMatchObject({ email: "a@example.com" });
    await expect(
      verifyReporterMagicToken(token, SECRET, now + 30 * 60 * 1_000),
    ).resolves.toBeNull();
  });

  it("rejects tampered tokens and wrong secrets", async () => {
    const now = Date.now();
    const token = await createReporterMagicToken("a@example.com", SECRET, now);
    const [prefix, payload, signature] = token.split(".");

    await expect(
      verifyReporterMagicToken(
        `${prefix}.${payload}.${signature}x`,
        SECRET,
        now,
      ),
    ).resolves.toBeNull();
    await expect(
      verifyReporterMagicToken(token, `${SECRET}-wrong`, now),
    ).resolves.toBeNull();
  });
});

describe("reporter sessions", () => {
  it("round-trips the reporter identity", async () => {
    const now = Date.parse("2026-12-07T00:00:00Z");
    const token = await createReporterSessionToken(
      { reporterId: "reporter-1", email: "a@example.com" },
      SECRET,
      now,
    );

    await expect(
      verifyReporterSessionToken(token, SECRET, now + 1_000),
    ).resolves.toMatchObject({
      reporterId: "reporter-1",
      email: "a@example.com",
    });
  });

  it("expires after 30 days", async () => {
    const now = Date.parse("2026-12-07T00:00:00Z");
    const token = await createReporterSessionToken(
      { reporterId: "reporter-1", email: "a@example.com" },
      SECRET,
      now,
    );

    await expect(
      verifyReporterSessionToken(
        token,
        SECRET,
        now + 31 * 24 * 60 * 60 * 1_000,
      ),
    ).resolves.toBeNull();
  });
});
