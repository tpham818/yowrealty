import generated from "./manifest.json";

/**
 * Offline media manifest.
 *
 * `scripts/build-media.ts` rewrites `manifest.json` after generating AVIF/WebP
 * derivatives and LQIPs. The public listing reads keep width/height/blur data in
 * Postgres (`listing_images`); this manifest is the source for the upload job
 * and any non-database media (hero/brand photography) added later.
 *
 * Keys are canonical R2 base keys without a width suffix, for example
 * `listings/my-khe-villa/8f3a2c`.
 */

export interface MediaSrcSet {
  avif: string;
  webp: string;
}

export interface MediaManifestEntry {
  width: number;
  height: number;
  /** 16–24px base64 placeholder. */
  blurDataUrl: string;
  srcSet: MediaSrcSet;
}

export interface MediaManifest {
  version: 1;
  images: Record<string, MediaManifestEntry>;
}

export const MEDIA_MANIFEST_VERSION = 1;

const manifest = generated as MediaManifest;

export const MEDIA_MANIFEST = manifest.images;

export function getMediaManifestEntry(
  imageId: string,
): MediaManifestEntry | null {
  return MEDIA_MANIFEST[imageId] ?? null;
}
