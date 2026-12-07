import "server-only";

/** Best-effort magic-link and report limiter; Cloudflare is authoritative. */

export const REPORT_RATE_LIMIT = {
  limit: 5,
  windowMs: 10 * 60 * 1000,
} as const;

interface ReportRateGlobal {
  __yowReportRateBuckets?: Map<string, number[]>;
}

const globalState = globalThis as typeof globalThis & ReportRateGlobal;

function buckets(): Map<string, number[]> {
  return (globalState.__yowReportRateBuckets ??= new Map<string, number[]>());
}

export function consumeReportRateLimit(
  key: string,
  now: number = Date.now(),
  limit = REPORT_RATE_LIMIT.limit,
): boolean {
  const store = buckets();
  const normalized = key.trim() || "unknown";
  const cutoff = now - REPORT_RATE_LIMIT.windowMs;
  const live = (store.get(normalized) ?? []).filter(
    (timestamp) => timestamp > cutoff,
  );

  if (live.length >= limit) {
    store.set(normalized, live);
    return false;
  }

  live.push(now);
  store.set(normalized, live);

  return true;
}

export function resetReportRateLimit(): void {
  globalState.__yowReportRateBuckets = new Map();
}
