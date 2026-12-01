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

  if (!MEDIA_BASE_URL) {
    throw new Error(
      `NEXT_PUBLIC_MEDIA_BASE_URL is required to resolve R2 key "${image.storageKey}".`,
    );
  }

  return `${MEDIA_BASE_URL}/${image.storageKey.replace(/^\/+/, "")}`;
}
