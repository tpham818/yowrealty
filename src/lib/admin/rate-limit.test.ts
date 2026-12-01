// @vitest-environment node

import { beforeEach, describe, expect, it } from "vitest";

import {
  ADMIN_LOGIN_RATE_LIMIT,
  checkAdminLoginLimit,
  clearAdminLoginFailures,
  recordAdminLoginFailure,
  resetAdminLoginRateLimit,
} from "./rate-limit";

beforeEach(() => {
  resetAdminLoginRateLimit();
});

describe("admin login rate limit", () => {
  it("allows five failures then locks the IP for the window", () => {
    const now = Date.UTC(2026, 11, 1, 9, 0, 0);

    for (
      let attempt = 0;
      attempt < ADMIN_LOGIN_RATE_LIMIT.perIp;
      attempt += 1
    ) {
      expect(checkAdminLoginLimit("203.0.113.4", { now }).allowed).toBe(true);
      recordAdminLoginFailure("203.0.113.4", now);
    }

    const locked = checkAdminLoginLimit("203.0.113.4", { now });

    expect(locked.allowed).toBe(false);
    expect(locked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("unlocks after the window elapses", () => {
    const now = Date.UTC(2026, 11, 1, 9, 0, 0);

    for (
      let attempt = 0;
      attempt < ADMIN_LOGIN_RATE_LIMIT.perIp;
      attempt += 1
    ) {
      recordAdminLoginFailure("198.51.100.9", now);
    }

    const later = now + ADMIN_LOGIN_RATE_LIMIT.windowMs + 1;

    expect(checkAdminLoginLimit("198.51.100.9", { now: later }).allowed).toBe(
      true,
    );
  });

  it("clears an IP after a successful login", () => {
    const now = Date.now();

    recordAdminLoginFailure("192.0.2.7", now);
    clearAdminLoginFailures("192.0.2.7");

    expect(checkAdminLoginLimit("192.0.2.7", { now }).allowed).toBe(true);
  });

  it("enforces a global cap across rotating IPs", () => {
    const now = Date.now();

    for (
      let attempt = 0;
      attempt < ADMIN_LOGIN_RATE_LIMIT.global;
      attempt += 1
    ) {
      recordAdminLoginFailure(`203.0.113.${attempt}`, now);
    }

    expect(checkAdminLoginLimit("198.51.100.99", { now }).allowed).toBe(false);
  });
});
