/**
 * R2 derivative naming and manifest helpers.
 *
 * The upload/media-build job writes one file per width/format using the
 * convention `<base>-<width>.<format>` (for example
 * `listings/my-khe-villa/8f3a2c-1200.avif`). The same convention lets the
 * `next/image` loader derive sibling widths at render time without a second
 * optimizer hop.
 *
 * Widths match the combined `images.deviceSizes`/`imageSizes` in
 * `next.config.ts`. Keep the two in sync.
 *
 * Both formats are generated. The loader serves the format named by the stored
 * key (AVIF for new uploads); the WebP set is the fallback for any future
 * `<picture>`/content-negotiation layer and for clients that need it.
 */

export const IMAGE_WIDTHS = [400, 800, 1200, 1600] as const;
export type ImageWidth = (typeof IMAGE_WIDTHS)[number];

export const IMAGE_FORMATS = ["avif", "webp"] as const;
export type ImageFormat = (typeof IMAGE_FORMATS)[number];

/** Ticket quality target: ~50–60 for both formats. */
export const IMAGE_QUALITY = {
  avif: 55,
  webp: 60,
} as const;

const WIDTH_SUFFIX = /-(\d+)(\.(?:avif|webp|jpe?g|png))$/i;

/** Strip a trailing `-<width>.<format>` so a key can be rebuilt at any width. */
export function baseMediaKey(key: string): string {
  return key.replace(/^\/+/, "").replace(WIDTH_SUFFIX, "$2");
}

/** Build the R2 key for one derivative, preserving the source format. */
export function derivativeKey(
  key: string,
  width: ImageWidth,
  format: ImageFormat,
): string {
  const base = baseMediaKey(key);
  const extension = `.${format}`;
  const withoutExtension = base.endsWith(extension)
    ? base.slice(0, -extension.length)
    : base.replace(/\.(?:jpe?g|png|avif|webp)$/i, "");

  return `${withoutExtension}-${width}${extension}`;
}

/** `srcset` string for one format. Used by the offline manifest generator. */
export function buildSrcSet(
  key: string,
  format: ImageFormat,
  widths: readonly ImageWidth[] = IMAGE_WIDTHS,
): string {
  return widths
    .map((width) => `${derivativeKey(key, width, format)} ${width}w`)
    .join(", ");
}

/**
 * Snap an arbitrary `next/image` width to the nearest generated width.
 * `next/image` is configured with exactly `IMAGE_WIDTHS`, so this is normally a
 * no-op; it keeps the loader safe if a caller overrides `deviceSizes`.
 */
export function nearestImageWidth(width: number): ImageWidth {
  let nearest: ImageWidth = IMAGE_WIDTHS[0];

  for (const candidate of IMAGE_WIDTHS) {
    if (Math.abs(candidate - width) < Math.abs(nearest - width)) {
      nearest = candidate;
    }
  }

  return nearest;
}

export interface RemotePattern {
  protocol: "http" | "https";
  hostname: string;
  port?: string;
}

/**
 * Build `images.remotePatterns` from the media origin.
 *
 * When no CDN is configured (local development and fixture builds), keep the
 * Unsplash placeholder host reachable. Production should set
 * `NEXT_PUBLIC_MEDIA_BASE_URL` and then only the CDN host is allowed.
 */
export function buildRemotePatterns(
  mediaBaseUrl: string | undefined,
): RemotePattern[] {
  const patterns = new Map<string, RemotePattern>();

  function add(value: string | undefined) {
    const trimmed = value?.trim();

    if (!trimmed) {
      return;
    }

    try {
      const url = new URL(trimmed);
      const protocol = url.protocol.replace(":", "");

      if (protocol !== "http" && protocol !== "https") {
        return;
      }

      const pattern: RemotePattern = {
        protocol,
        hostname: url.hostname,
      };

      if (url.port) {
        pattern.port = url.port;
      }

      patterns.set(
        `${pattern.protocol}://${pattern.hostname}:${pattern.port ?? ""}`,
        pattern,
      );
    } catch {
      // A relative URL (local fixtures) has no remote host to allow.
    }
  }

  add(mediaBaseUrl);

  if (patterns.size === 0) {
    add("https://images.unsplash.com");
  }

  return [...patterns.values()];
}
