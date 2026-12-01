import "server-only";

import { createHash } from "node:crypto";

import sharp from "sharp";

import {
  IMAGE_FORMATS,
  IMAGE_QUALITY,
  IMAGE_WIDTHS,
  type ImageFormat,
  type ImageWidth,
} from "./derivatives";
import { R2_MAX_ORIGINAL_BYTES } from "./r2";

/**
 * Server-side derivative generation for one uploaded photo (YOW-0015).
 *
 * Runs in a Node.js route invocation with `sharp`. The original is normalized
 * (orientation applied, EXIF/GPS dropped), then encoded to AVIF + WebP at the
 * four widths the custom image loader requests. A 24px WebP LQIP is stored in
 * Postgres; no image bytes or absolute URLs are.
 */

export interface ProcessedDerivative {
  key: string;
  body: Uint8Array;
  contentType: string;
}

export interface ProcessedPhoto {
  width: number;
  height: number;
  blurDataUrl: string;
  /** `listings/<slug>/<hash>-1200.avif`, the canonical stored key. */
  storageKey: string;
  derivatives: ProcessedDerivative[];
}

const MAX_INPUT_PIXELS = 100_000_000;
const HASH_LENGTH = 16;

function contentTypeFor(format: ImageFormat): string {
  return format === "avif" ? "image/avif" : "image/webp";
}

async function encode(
  input: Buffer,
  width: ImageWidth,
  format: ImageFormat,
): Promise<Uint8Array> {
  const pipeline = sharp(input)
    .resize({ width, fit: "inside", withoutEnlargement: true })
    .toColourspace("srgb");

  const output =
    format === "avif"
      ? await pipeline.avif({ quality: IMAGE_QUALITY.avif }).toBuffer()
      : await pipeline.webp({ quality: IMAGE_QUALITY.webp }).toBuffer();

  return new Uint8Array(output);
}

/** Content-hash prefix so a replaced photo never reuses an immutable URL. */
export function mediaContentHash(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex").slice(0, HASH_LENGTH);
}

export function buildStorageKey(
  slug: string,
  hash: string,
  width: ImageWidth = 1200,
  format: ImageFormat = "avif",
): string {
  return `listings/${slug}/${hash}-${width}.${format}`;
}

/**
 * Normalize and encode one image. Throws on corrupt input or oversized files;
 * the route marks the media job failed and never inserts a public image row.
 */
export async function processPhoto(
  bytes: Uint8Array,
  slug: string,
): Promise<ProcessedPhoto> {
  if (bytes.byteLength === 0 || bytes.byteLength > R2_MAX_ORIGINAL_BYTES) {
    throw new Error("The image is empty or larger than 15 MB.");
  }

  const normalized = await sharp(bytes, {
    failOn: "error",
    limitInputPixels: MAX_INPUT_PIXELS,
  })
    .rotate()
    .toBuffer({ resolveWithObject: true });

  const width = normalized.info.width;
  const height = normalized.info.height;

  if (!width || !height) {
    throw new Error("The image has no usable dimensions.");
  }

  const hash = mediaContentHash(bytes);
  const derivatives: ProcessedDerivative[] = [];

  for (const targetWidth of IMAGE_WIDTHS) {
    for (const format of IMAGE_FORMATS) {
      derivatives.push({
        key: buildStorageKey(slug, hash, targetWidth, format),
        body: await encode(normalized.data, targetWidth, format),
        contentType: contentTypeFor(format),
      });
    }
  }

  const blur = await sharp(normalized.data)
    .resize({ width: 24 })
    .webp({ quality: 40 })
    .toBuffer();

  return {
    width,
    height,
    blurDataUrl: `data:image/webp;base64,${blur.toString("base64")}`,
    storageKey: buildStorageKey(slug, hash),
    derivatives,
  };
}
