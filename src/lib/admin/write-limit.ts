/**
 * Best-effort write limiter for authenticated admin mutations (YOW-0015).
 *
 * The Cloudflare edge rule is authoritative; this only stops a runaway script
 * inside one serverless instance. Uploads have their own, tighter limit.
 */

export const ADMIN_WRITE_RATE_LIMIT = {
  limit: 60,
  windowMs: 60 * 1000,
} as const;

interface WriteLimiterGlobal {
  __yowAdminWriteBuckets?: Map<string, number[]>;
}

const globalState = globalThis as typeof globalThis & WriteLimiterGlobal;

function buckets(): Map<string, number[]> {
  return (globalState.__yowAdminWriteBuckets ??= new Map<string, number[]>());
}

export function consumeAdminWrite(
  ip: string,
  now: number = Date.now(),
): boolean {
  const store = buckets();
  const key = ip.trim() || "unknown";
  const cutoff = now - ADMIN_WRITE_RATE_LIMIT.windowMs;
  const live = (store.get(key) ?? []).filter((timestamp) => timestamp > cutoff);

  if (live.length >= ADMIN_WRITE_RATE_LIMIT.limit) {
    store.set(key, live);

    return false;
  }

  live.push(now);
  store.set(key, live);

  return true;
}

/** Test helper. */
export function resetAdminWriteLimit(): void {
  globalState.__yowAdminWriteBuckets = new Map<string, number[]>();
}
