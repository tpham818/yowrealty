/**
 * Best-effort admin login rate limit (YOW-0015).
 *
 * The Cloudflare edge rule is authoritative; this in-memory limiter is defence
 * in depth for a single serverless instance. Five failures per IP inside a
 * 15-minute window lock that IP for the rest of the window, and a global cap
 * stops one botnet rotating addresses. A successful login clears the IP's
 * failures.
 */

export const ADMIN_LOGIN_RATE_LIMIT = {
  /** Failed attempts allowed per IP before lockout. */
  perIp: 5,
  /** Failed attempts across all IPs in the same window. */
  global: 25,
  windowMs: 15 * 60 * 1000,
} as const;

interface IpState {
  failures: number[];
  lockedUntil: number;
}

interface AdminLoginLimiterGlobal {
  __yowAdminLoginLimiter?: {
    ips: Map<string, IpState>;
    globalFailures: number[];
  };
}

const globalState = globalThis as typeof globalThis & AdminLoginLimiterGlobal;

function store() {
  return (globalState.__yowAdminLoginLimiter ??= {
    ips: new Map<string, IpState>(),
    globalFailures: [],
  });
}

function keyFor(ip: string): string {
  return ip.trim() || "unknown";
}

function prune(now: number) {
  const { ips, globalFailures } = store();
  const cutoff = now - ADMIN_LOGIN_RATE_LIMIT.windowMs;

  for (const [key, state] of ips) {
    state.failures = state.failures.filter((timestamp) => timestamp > cutoff);

    if (state.failures.length === 0 && state.lockedUntil <= now) {
      ips.delete(key);
    }
  }

  store().globalFailures = globalFailures.filter(
    (timestamp) => timestamp > cutoff,
  );
}

export interface AdminLoginLimit {
  allowed: boolean;
  /** Seconds until another attempt is allowed; 0 when allowed. */
  retryAfterSeconds: number;
}

/** Check without recording an attempt. */
export function checkAdminLoginLimit(
  ip: string,
  options: { now?: number; global?: boolean } = {},
): AdminLoginLimit {
  const now = options.now ?? Date.now();

  prune(now);

  const state = store().ips.get(keyFor(ip));

  if (state && state.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((state.lockedUntil - now) / 1000),
      ),
    };
  }

  if (
    (options.global ?? true) &&
    store().globalFailures.length >= ADMIN_LOGIN_RATE_LIMIT.global
  ) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil(
          (store().globalFailures[0]! + ADMIN_LOGIN_RATE_LIMIT.windowMs - now) /
            1000,
        ),
      ),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

/**
 * Record a failed password or captcha attempt.
 *
 * Every failure counts toward the global bucket; the IP locks after
 * `perIp` failures. Returns the limit state after recording.
 */
export function recordAdminLoginFailure(
  ip: string,
  now: number = Date.now(),
): AdminLoginLimit {
  prune(now);

  const { ips, globalFailures } = store();
  const key = keyFor(ip);
  const state = ips.get(key) ?? { failures: [], lockedUntil: 0 };

  state.failures.push(now);
  globalFailures.push(now);

  if (state.failures.length >= ADMIN_LOGIN_RATE_LIMIT.perIp) {
    state.lockedUntil = now + ADMIN_LOGIN_RATE_LIMIT.windowMs;
  }

  ips.set(key, state);

  return checkAdminLoginLimit(key, { now });
}

/** Clear an IP's failures after a successful login. */
export function clearAdminLoginFailures(ip: string): void {
  store().ips.delete(keyFor(ip));
}

/** Test helper: reset every bucket. */
export function resetAdminLoginRateLimit(): void {
  globalState.__yowAdminLoginLimiter = {
    ips: new Map<string, IpState>(),
    globalFailures: [],
  };
}
