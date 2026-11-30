import { beforeEach, describe, expect, it } from "vitest";

import {
  CONTACT_RATE_LIMIT,
  consumeContactRateLimit,
  resetContactRateLimit,
} from "./rate-limit";

const START = Date.UTC(2026, 10, 30, 9, 0, 0);

describe("contact rate limit", () => {
  beforeEach(() => {
    resetContactRateLimit();
  });

  it("allows five attempts and rejects the sixth in one window", () => {
    for (let attempt = 0; attempt < CONTACT_RATE_LIMIT.limit; attempt += 1) {
      expect(consumeContactRateLimit("203.0.113.1", START)).toBe(true);
    }

    expect(consumeContactRateLimit("203.0.113.1", START + 1)).toBe(false);
  });

  it("tracks IPs independently", () => {
    for (let attempt = 0; attempt < CONTACT_RATE_LIMIT.limit; attempt += 1) {
      consumeContactRateLimit("203.0.113.1", START);
    }

    expect(consumeContactRateLimit("203.0.113.1", START)).toBe(false);
    expect(consumeContactRateLimit("203.0.113.2", START)).toBe(true);
  });

  it("lets an IP through again after the window passes", () => {
    for (let attempt = 0; attempt < CONTACT_RATE_LIMIT.limit; attempt += 1) {
      consumeContactRateLimit("203.0.113.1", START);
    }

    expect(consumeContactRateLimit("203.0.113.1", START)).toBe(false);
    expect(
      consumeContactRateLimit(
        "203.0.113.1",
        START + CONTACT_RATE_LIMIT.windowMs + 1,
      ),
    ).toBe(true);
  });

  it("shares a bucket when the IP is missing", () => {
    for (let attempt = 0; attempt < CONTACT_RATE_LIMIT.limit; attempt += 1) {
      expect(consumeContactRateLimit("", START)).toBe(true);
    }

    expect(consumeContactRateLimit("", START)).toBe(false);
  });
});
