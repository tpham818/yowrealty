/**
 * Best-effort media upload limiter (YOW-0015).
 *
 * Each processed image is one signed download, one sharp run and up to eight
 * R2 writes, so uploads are limited separately from ordinary writes. The
 * Cloudflare edge rule remains authoritative.
 */

export const MEDIA_UPLOAD_RATE_LIMIT = {
  limit: 10,
  windowMs: 60 * 1000,
} as const;

interface UploadLimiterGlobal {
  __yowMediaUploadBuckets?: Map<string, number[]>;
}

const globalState = globalThis as typeof globalThis & UploadLimiterGlobal;

function buckets(): Map<string, number[]> {
  return (globalState.__yowMediaUploadBuckets ??= new Map<string, number[]>());
}

export function consumeMediaUpload(
  ip: string,
  now: number = Date.now(),
): boolean {
  const store = buckets();
  const key = ip.trim() || "unknown";
  const cutoff = now - MEDIA_UPLOAD_RATE_LIMIT.windowMs;
  const live = (store.get(key) ?? []).filter((timestamp) => timestamp > cutoff);

  if (live.length >= MEDIA_UPLOAD_RATE_LIMIT.limit) {
    store.set(key, live);

    return false;
  }

  live.push(now);
  store.set(key, live);

  return true;
}

/** Test helper. */
export function resetMediaUploadLimit(): void {
  globalState.__yowMediaUploadBuckets = new Map<string, number[]>();
}
