import { describe, expect, it } from "vitest";

import { assertResetConfirmed, isLocalDatabaseUrl } from "./reset-guard";

describe("isLocalDatabaseUrl", () => {
  it.each([
    "postgres://yow:yow@127.0.0.1:5433/yowrealty",
    "postgres://yow:yow@localhost:5432/yowrealty",
    "postgres://yow:yow@db.localtest.me:5432/yowrealty",
    "postgres://yow:yow@postgres:5432/yowrealty",
    "postgres://yow:yow@host.docker.internal:5432/yowrealty",
    "postgres://yow:yow@[::1]:5432/yowrealty",
  ])("accepts %s", (url) => {
    expect(isLocalDatabaseUrl(url)).toBe(true);
  });

  it.each([
    "postgres://user:pass@ep-cool-name-123.ap-southeast-1.aws.neon.tech/neondb",
    "postgres://user:pass@db.example.com:5432/yowrealty",
    "postgres://user:pass@localhost.evil.com/yowrealty",
    "mysql://yow:yow@127.0.0.1/yowrealty",
    "not a url",
    "",
  ])("rejects %s", (url) => {
    expect(isLocalDatabaseUrl(url)).toBe(false);
  });
});

describe("assertResetConfirmed", () => {
  const local = "postgres://yow:yow@127.0.0.1:5433/yowrealty";

  it("does nothing when reset is not requested", () => {
    expect(() =>
      assertResetConfirmed(false, {
        confirm: false,
        connectionString: "postgres://user:pass@prod.example.com/db",
        environment: {},
      }),
    ).not.toThrow();
  });

  it("requires --confirm", () => {
    expect(() =>
      assertResetConfirmed(true, {
        confirm: false,
        connectionString: local,
        environment: {},
      }),
    ).toThrow(/--confirm/);
  });

  it("accepts a confirmed local reset", () => {
    expect(() =>
      assertResetConfirmed(true, {
        confirm: true,
        connectionString: local,
        environment: {},
      }),
    ).not.toThrow();
  });

  it("refuses a confirmed remote reset", () => {
    expect(() =>
      assertResetConfirmed(true, {
        confirm: true,
        connectionString:
          "postgres://user:pass@ep-cool-name.ap-southeast-1.aws.neon.tech/neondb",
        environment: {},
      }),
    ).toThrow(/local database/);
  });

  it("refuses production even with confirmation", () => {
    expect(() =>
      assertResetConfirmed(true, {
        confirm: true,
        connectionString: local,
        environment: { NODE_ENV: "production" },
      }),
    ).toThrow(/production/);

    expect(() =>
      assertResetConfirmed(true, {
        confirm: true,
        connectionString: local,
        environment: { VERCEL_ENV: "production" },
      }),
    ).toThrow(/production/);
  });
});
