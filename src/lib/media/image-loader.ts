"use client";

import {
  IMAGE_FORMATS,
  nearestImageWidth,
  type ImageFormat,
} from "./derivatives";

export interface ImageLoaderProps {
  src: string;
  width: number;
  quality?: number;
}

const UNSPLASH_HOST = "images.unsplash.com";

function parseAbsoluteUrl(src: string): URL | null {
  try {
    return new URL(src);
  } catch {
    return null;
  }
}

function isMediaOrigin(url: URL): boolean {
  const base = process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.trim();

  if (!base) {
    return false;
  }

  try {
    return new URL(base).origin === url.origin;
  } catch {
    return false;
  }
}

function isDerivativeFormat(extension: string): extension is ImageFormat {
  return (IMAGE_FORMATS as readonly string[]).includes(extension);
}

/**
 * Rewrite one image URL to a pre-generated width.
 *
 * - Absolute Unsplash placeholder URLs get a new `w` (and `q`) parameter. This
 *   makes the current fixture photos responsive at zero Vercel cost.
 * - R2 derivative URLs (`...-1200.avif`) are rewritten to a sibling width,
 *   using the naming convention produced by `scripts/build-media.ts`.
 * - Anything else (data URIs, local `/brand` assets, arbitrary URLs) is
 *   returned unchanged.
 *
 * The loader never emits `/_next/image`; production requests go straight to
 * `cdn.<domain>` and are cached immutably by Cloudflare.
 */
export default function imageLoader({
  src,
  width,
  quality,
}: ImageLoaderProps): string {
  if (!src || src.startsWith("data:") || src.startsWith("blob:")) {
    return src;
  }

  const url = parseAbsoluteUrl(src);

  // Unsplash is a local fixture fallback only. Production must serve images
  // from the configured media CDN, so a stray Unsplash URL is left alone and
  // fails closed against the production CSP.
  if (
    url &&
    url.hostname === UNSPLASH_HOST &&
    process.env.NODE_ENV !== "production"
  ) {
    url.searchParams.set("w", String(width));
    url.searchParams.set("auto", "format");

    if (quality) {
      url.searchParams.set("q", String(quality));
    }

    return url.toString();
  }

  // Local development stores uploads under `/public/uploads`; they use the
  // same `<base>-<width>.<format>` convention as R2.
  const isLocalUpload = !url && src.startsWith("/uploads/");

  // Only rewrite URLs that are clearly generated derivatives. Another relative
  // path from `/public` must never gain a `-1200` suffix.
  const path = url ? url.pathname : src;
  const match = path.match(/^(.*?)(?:-(\d+))?\.([a-z0-9]+)$/i);

  if (!match) {
    return src;
  }

  const [, prefix = "", , extension = ""] = match;

  if (!isDerivativeFormat(extension.toLowerCase())) {
    return src;
  }

  // Only rewrite URLs served from the configured media CDN. Arbitrary third
  // party URLs may use similar names without sibling derivatives.
  if (!isLocalUpload && (!url || !isMediaOrigin(url))) {
    return src;
  }

  const targetWidth = nearestImageWidth(width);
  const nextPath = `${prefix}-${targetWidth}.${extension.toLowerCase()}`;

  if (isLocalUpload) {
    return nextPath;
  }

  if (!url) {
    return src;
  }

  url.pathname = nextPath;

  return url.toString();
}
