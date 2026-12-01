// @vitest-environment node

import { hash } from "bcryptjs";
import { describe, expect, it } from "vitest";

import {
  getAdminPasswordHash,
  isSupportedPasswordHash,
  verifyAdminPassword,
} from "./password";

describe("admin password", () => {
  it("verifies a bcrypt hash", async () => {
    const digest = await hash("correct horse battery staple", 4);

    expect(
      await verifyAdminPassword("correct horse battery staple", digest),
    ).toBe(true);
    expect(await verifyAdminPassword("wrong password", digest)).toBe(false);
  });

  it("fails closed for missing passwords, missing hashes and bad prefixes", async () => {
    expect(await verifyAdminPassword("", "$2b$04$abcdefghijklmnopqrstuv")).toBe(
      false,
    );
    expect(await verifyAdminPassword("secret", "")).toBe(false);
    expect(await verifyAdminPassword("secret", "plain-text-hash")).toBe(false);
  });

  it("rejects over-long input before bcrypt's 72-byte truncation", async () => {
    const digest = await hash("short", 4);

    expect(await verifyAdminPassword("x".repeat(500), digest)).toBe(false);
  });

  it("recognises supported bcrypt prefixes", () => {
    expect(isSupportedPasswordHash("$2a$12$abc")).toBe(true);
    expect(isSupportedPasswordHash("$2b$12$abc")).toBe(true);
    expect(isSupportedPasswordHash("$2y$12$abc")).toBe(true);
    expect(isSupportedPasswordHash("$argon2id$v=19$m=1")).toBe(false);
  });

  it("reads ADMIN_PASSWORD_HASH from the environment", () => {
    const previous = process.env.ADMIN_PASSWORD_HASH;

    process.env.ADMIN_PASSWORD_HASH = "  $2b$12$hash  ";

    expect(getAdminPasswordHash()).toBe("$2b$12$hash");

    if (previous === undefined) {
      delete process.env.ADMIN_PASSWORD_HASH;
    } else {
      process.env.ADMIN_PASSWORD_HASH = previous;
    }
  });
});
