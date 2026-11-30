import { describe, expect, it } from "vitest";

import { getClientIp } from "./ip";

describe("getClientIp", () => {
  it("prefers CF-Connecting-IP when the request came through Cloudflare", () => {
    const headers = new Headers({
      "cf-ray": "8a1b2c3d4e5f-SIN",
      "cf-connecting-ip": "203.0.113.10",
      "x-forwarded-for": "198.51.100.9, 10.0.0.1",
    });

    expect(getClientIp(headers)).toBe("203.0.113.10");
  });

  it("uses the first X-Forwarded-For hop without Cloudflare", () => {
    const headers = new Headers({
      "x-forwarded-for": "198.51.100.9, 10.0.0.1",
    });

    expect(getClientIp(headers)).toBe("198.51.100.9");
  });

  it("falls back to X-Real-IP and then a shared unknown value", () => {
    expect(getClientIp(new Headers({ "x-real-ip": "198.51.100.8" }))).toBe(
      "198.51.100.8",
    );
    expect(getClientIp(new Headers())).toBe("unknown");
  });

  it("ignores an empty CF-Connecting-IP and falls through", () => {
    const headers = new Headers({
      "cf-ray": "8a1b2c3d4e5f-SIN",
      "cf-connecting-ip": " ",
      "x-forwarded-for": "198.51.100.9",
    });

    expect(getClientIp(headers)).toBe("198.51.100.9");
  });
});
