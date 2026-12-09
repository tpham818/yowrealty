import "server-only";

/**
 * Best-effort in-memory newsletter rate limit.
 *
 * The authoritative limit belongs at the Cloudflare edge, like the contact
 * form's rule. Serverless instances do not share this map, so it is defense in
 * depth only: it stops a single warm instance from being hammered, and the
 * unique email index stops the table from filling with duplicates.
 */

export const BLOG_SUBSCRIBE_RATE_LIMIT = {
  limit: 5,
  windowMs: 10 * 60 * 1000,
} as const;

interface BlogSubscribeRateLimitGlobal {
  __yowBlogSubscribeRateLimitBuckets?: Map<string, number[]>;
}

const globalState = globalThis as typeof globalThis &
  BlogSubscribeRateLimitGlobal;
const buckets =
  globalState.__yowBlogSubscribeRateLimitBuckets ??
  (globalState.__yowBlogSubscribeRateLimitBuckets = new Map<
    string,
    number[]
  >());

function prune(now: number) {
  for (const [ip, timestamps] of buckets) {
    const live = timestamps.filter(
      (timestamp) => now - timestamp < BLOG_SUBSCRIBE_RATE_LIMIT.windowMs,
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
export function consumeBlogSubscribeRateLimit(
  ip: string,
  now: number = Date.now(),
): boolean {
  prune(now);

  const key = ip.trim() || "unknown";
  const timestamps = buckets.get(key) ?? [];

  if (timestamps.length >= BLOG_SUBSCRIBE_RATE_LIMIT.limit) {
    buckets.set(key, timestamps);

    return false;
  }

  timestamps.push(now);
  buckets.set(key, timestamps);

  return true;
}

/** Test helper: clear every bucket. */
export function resetBlogSubscribeRateLimit() {
  buckets.clear();
}
