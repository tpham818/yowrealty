// @vitest-environment node

import { describe, expect, it } from "vitest";

import { isSameOrigin } from "./origin";

function headers(entries: Record<string, string>): Headers {
  return new Headers(entries);
}

describe("admin origin validation", () => {
  it("accepts a matching Origin and Host", () => {
    expect(
      isSameOrigin(
        headers({ origin: "https://yowrealty.vn", host: "yowrealty.vn" }),
        { isProduction: true },
      ),
    ).toBe(true);
  });

  it("accepts the configured public site URL behind a proxy", () => {
    expect(
      isSameOrigin(
        headers({
          origin: "https://yowrealty.vn",
          host: "internal.vercel.app",
        }),
        { isProduction: true, siteUrl: "https://yowrealty.vn" },
      ),
    ).toBe(true);
  });

  it("rejects a cross-site Origin", () => {
    expect(
      isSameOrigin(
        headers({ origin: "https://evil.example", host: "yowrealty.vn" }),
        { isProduction: true },
      ),
    ).toBe(false);
  });

  it("rejects a missing Origin in production and allows it in development", () => {
    expect(
      isSameOrigin(headers({ host: "yowrealty.vn" }), { isProduction: true }),
    ).toBe(false);
    expect(
      isSameOrigin(headers({ host: "localhost:3000" }), {
        isProduction: false,
      }),
    ).toBe(true);
  });

  it("rejects a malformed Origin", () => {
    expect(
      isSameOrigin(headers({ origin: "not a url", host: "yowrealty.vn" }), {
        isProduction: true,
      }),
    ).toBe(false);
  });
});
