/** Canonical site origin for metadata, canonical links and JSON-LD. */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";

/** Resolve a route path (including query/hash) against the site origin. */
export function absoluteUrl(path: string): string {
  return new URL(path, SITE_URL).toString();
}
