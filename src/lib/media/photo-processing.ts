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
 * Pure image processing shared by the admin upload route and the offline
 * fixture importer (YOW-0015).
 *
 * This module deliberately has no `server-only` guard so CLI scripts can import
 * it. Keep it free of request, cache and database dependencies.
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
  /** `<prefix>/<hash>-1200.avif`, the canonical stored key. */
  storageKey: string;
  derivatives: ProcessedDerivative[];
}

const MAX_INPUT_PIXELS = 100_000_000;
const HASH_LENGTH = 16;
const SOURCE_MAX_EDGE = 2400;
const SOURCE_JPEG_QUALITY = 82;
const SOURCE_WEBP_QUALITY = 82;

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

/**
 * Content-addressed key. The listing slug is deliberately absent: slugs can be
 * edited, while the bytes (and therefore this key) never change. Callers pass
 * `blog` for editorial covers so they live in their own public folder.
 */
export function buildStorageKey(
  hash: string,
  width: ImageWidth = 1200,
  format: ImageFormat = "avif",
  prefix = "listings",
): string {
  return `${prefix}/${hash}-${width}.${format}`;
}

/**
 * Normalize and encode one image. Throws on corrupt input or oversized files.
 */
export async function processPhoto(
  bytes: Uint8Array,
  options: { prefix?: string } = {},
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
  const prefix = options.prefix ?? "listings";
  const derivatives: ProcessedDerivative[] = [];

  for (const targetWidth of IMAGE_WIDTHS) {
    for (const format of IMAGE_FORMATS) {
      derivatives.push({
        key: buildStorageKey(hash, targetWidth, format, prefix),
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
    storageKey: buildStorageKey(hash, 1200, "avif", prefix),
    derivatives,
  };
}

export interface CompressedOriginal {
  body: Uint8Array;
  contentType: "image/jpeg" | "image/webp";
  extension: "jpg" | "webp";
  hash: string;
  width: number;
  height: number;
}

/**
 * Produce a compact archive copy of the source image.
 *
 * This is the TinyPNG-style step: orientation is normalized, metadata is
 * dropped, the long edge is capped at 2400px, and the pixels are re-encoded
 * once with mozjpeg (or WebP when alpha must be preserved). The public
 * derivatives are generated from the raw upload before this runs, so this only
 * changes what is retained for future reprocessing.
 */
export async function compressOriginal(
  bytes: Uint8Array,
): Promise<CompressedOriginal> {
  if (bytes.byteLength === 0 || bytes.byteLength > R2_MAX_ORIGINAL_BYTES) {
    throw new Error("The image is empty or larger than 15 MB.");
  }

  const source = sharp(bytes, {
    failOn: "error",
    limitInputPixels: MAX_INPUT_PIXELS,
  }).rotate();
  const metadata = await source.metadata();

  if (!metadata.width || !metadata.height) {
    throw new Error("The image has no usable dimensions.");
  }

  // Preserve transparency for PNG/WebP graphics; photos use mozjpeg.
  const hasAlpha = Boolean(metadata.hasAlpha);
  const resized = sharp(bytes, {
    failOn: "error",
    limitInputPixels: MAX_INPUT_PIXELS,
  })
    .rotate()
    .resize({
      width: SOURCE_MAX_EDGE,
      height: SOURCE_MAX_EDGE,
      fit: "inside",
      withoutEnlargement: true,
    });

  const encoded = hasAlpha
    ? await resized
        .webp({ quality: SOURCE_WEBP_QUALITY, effort: 4 })
        .toBuffer({ resolveWithObject: true })
    : await resized
        .jpeg({
          quality: SOURCE_JPEG_QUALITY,
          mozjpeg: true,
          progressive: true,
          chromaSubsampling: "4:2:0",
        })
        .toBuffer({ resolveWithObject: true });

  const body = new Uint8Array(encoded.data);

  return {
    body,
    contentType: hasAlpha ? "image/webp" : "image/jpeg",
    extension: hasAlpha ? "webp" : "jpg",
    hash: mediaContentHash(body),
    width: encoded.info.width,
    height: encoded.info.height,
  };
}
