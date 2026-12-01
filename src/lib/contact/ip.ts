import "server-only";

/**
 * Resolve the visitor IP used for contact rate limiting.
 *
 * Behind Cloudflare (`CF-Ray` present) `CF-Connecting-IP` is authoritative and
 * cannot contain a comma-separated chain. Only when the request did not come
 * through Cloudflare (local development, previews without the proxy) do we
 * fall back to the first `X-Forwarded-For` hop as a best effort.
 */
export function getClientIp(headers: Headers): string {
  const cfRay = headers.get("cf-ray");

  if (cfRay) {
    const cloudflareIp = headers.get("cf-connecting-ip")?.trim();

    if (cloudflareIp) {
      return cloudflareIp;
    }
  }

  const realIp = headers.get("x-real-ip")?.trim();

  if (realIp) {
    return realIp;
  }

  const forwarded = headers.get("x-forwarded-for");
  const firstHop = forwarded?.split(",")[0]?.trim();

  return firstHop || "unknown";
}
