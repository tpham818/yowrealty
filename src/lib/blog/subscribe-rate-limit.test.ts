import { beforeEach, describe, expect, it } from "vitest";

import {
  BLOG_SUBSCRIBE_RATE_LIMIT,
  consumeBlogSubscribeRateLimit,
  resetBlogSubscribeRateLimit,
} from "./subscribe-rate-limit";

const START = Date.UTC(2026, 11, 9, 9, 0, 0);

describe("blog subscribe rate limit", () => {
  beforeEach(() => {
    resetBlogSubscribeRateLimit();
  });

  it("allows five attempts and rejects the sixth in one window", () => {
    for (
      let attempt = 0;
      attempt < BLOG_SUBSCRIBE_RATE_LIMIT.limit;
      attempt += 1
    ) {
      expect(consumeBlogSubscribeRateLimit("203.0.113.1", START)).toBe(true);
    }

    expect(consumeBlogSubscribeRateLimit("203.0.113.1", START + 1)).toBe(false);
  });

  it("tracks IPs independently", () => {
    for (
      let attempt = 0;
      attempt < BLOG_SUBSCRIBE_RATE_LIMIT.limit;
      attempt += 1
    ) {
      consumeBlogSubscribeRateLimit("203.0.113.1", START);
    }

    expect(consumeBlogSubscribeRateLimit("203.0.113.1", START)).toBe(false);
    expect(consumeBlogSubscribeRateLimit("203.0.113.2", START)).toBe(true);
  });

  it("lets an IP through again after the window passes", () => {
    for (
      let attempt = 0;
      attempt < BLOG_SUBSCRIBE_RATE_LIMIT.limit;
      attempt += 1
    ) {
      consumeBlogSubscribeRateLimit("203.0.113.1", START);
    }

    expect(consumeBlogSubscribeRateLimit("203.0.113.1", START)).toBe(false);
    expect(
      consumeBlogSubscribeRateLimit(
        "203.0.113.1",
        START + BLOG_SUBSCRIBE_RATE_LIMIT.windowMs + 1,
      ),
    ).toBe(true);
  });

  it("shares a bucket when the IP is missing", () => {
    for (
      let attempt = 0;
      attempt < BLOG_SUBSCRIBE_RATE_LIMIT.limit;
      attempt += 1
    ) {
      expect(consumeBlogSubscribeRateLimit("", START)).toBe(true);
    }

    expect(consumeBlogSubscribeRateLimit("", START)).toBe(false);
  });
});
