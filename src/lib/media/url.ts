/**
 * Public media URL resolution.
 *
 * Postgres stores R2 object keys, never absolute CDN URLs, so a domain change
 * or preview/production split needs no data migration. Mock rows still carry a
 * temporary `external_url` until real photography is uploaded (YOW-0015).
 * The custom loader in `image-loader.ts` expands the returned 1200px key into
 * the pre-generated responsive widths.
 */
const MEDIA_BASE_URL = process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.trim().replace(
  /\/+$/,
  "",
);

/** Local dev fallback: derivatives are written under `public/uploads`. */
const LOCAL_MEDIA_ENABLED =
  process.env.NODE_ENV !== "production" ||
  process.env.MEDIA_LOCAL_STORAGE === "true";

export function resolveStoredMediaUrl(key: string, label = "media"): string {
  const clean = key.replace(/^\/+/, "");

  if (!MEDIA_BASE_URL) {
    if (LOCAL_MEDIA_ENABLED) {
      return `/uploads/${clean}`;
    }

    throw new Error(
      `NEXT_PUBLIC_MEDIA_BASE_URL is required to resolve ${label} key "${key}".`,
    );
  }

  return `${MEDIA_BASE_URL}/${clean}`;
}

export function resolveMediaUrl(
  image: { storageKey: string | null; externalUrl: string | null },
  slug: string,
): string {
  if (image.externalUrl) {
    return image.externalUrl;
  }

  if (!image.storageKey) {
    throw new Error(`Image for listing "${slug}" has no public source.`);
  }

  return resolveStoredMediaUrl(image.storageKey, `image for "${slug}"`);
}

/**
 * Resolve a free-form image field that may hold a local `/media/...` path, an
 * absolute URL, or a storage key produced by the admin upload pipeline.
 * Unresolvable keys return an empty string so a preview can fall back cleanly.
 */
export function resolveImageSource(value: string, label = "image"): string {
  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  if (trimmed.startsWith("/") || /^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  try {
    return resolveStoredMediaUrl(trimmed, label);
  } catch {
    return "";
  }
}
