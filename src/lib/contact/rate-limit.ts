import "server-only";

/**
 * Best-effort in-memory contact rate limit.
 *
 * The authoritative limit is the Cloudflare edge rule on
 * `POST /[locale]/contact` (5 per 10 minutes per IP). Serverless instances do
 * not share this map, so it is defense in depth only.
 */

export const CONTACT_RATE_LIMIT = {
  limit: 5,
  windowMs: 10 * 60 * 1000,
} as const;

interface ContactRateLimitGlobal {
  __yowContactRateLimitBuckets?: Map<string, number[]>;
}

const globalState = globalThis as typeof globalThis & ContactRateLimitGlobal;
const buckets =
  globalState.__yowContactRateLimitBuckets ??
  (globalState.__yowContactRateLimitBuckets = new Map<string, number[]>());

function prune(now: number) {
  for (const [ip, timestamps] of buckets) {
    const live = timestamps.filter(
      (timestamp) => now - timestamp < CONTACT_RATE_LIMIT.windowMs,
    );

    if (live.length === 0) {
      buckets.delete(ip);
    } else {
      buckets.set(ip, live);
    }
  }
}

/**
 * Record an attempt for `ip` and report whether it is allowed.
 *
 * Five attempts are allowed in the window; the sixth is rejected. An empty IP
 * falls back to a shared bucket rather than disabling the limit.
 */
export function consumeContactRateLimit(
  ip: string,
  now: number = Date.now(),
): boolean {
  prune(now);

  const key = ip.trim() || "unknown";
  const timestamps = buckets.get(key) ?? [];

  if (timestamps.length >= CONTACT_RATE_LIMIT.limit) {
    buckets.set(key, timestamps);

    return false;
  }

  timestamps.push(now);
  buckets.set(key, timestamps);

  return true;
}

/** Test helper: clear every bucket. */
export function resetContactRateLimit() {
  buckets.clear();
}
