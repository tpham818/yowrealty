import { AwsClient } from "aws4fetch";

import {
  IMAGE_FORMATS,
  IMAGE_WIDTHS,
  baseMediaKey,
  type ImageFormat,
  type ImageWidth,
} from "./derivatives";

/**
 * Private Cloudflare R2 storage for admin photo uploads (YOW-0015).
 *
 * Originals live in a private bucket and derivatives in the public bucket that
 * `NEXT_PUBLIC_MEDIA_BASE_URL` already points at. The browser only ever
 * receives a short-lived presigned PUT for one key; the server reads the
 * original with signed credentials, validates the magic bytes, and writes the
 * public derivatives.
 *
 * No secret or absolute bucket endpoint is ever sent to the browser.
 */

export const ORIGINAL_PREFIX = "originals/";

export const R2_MAX_ORIGINAL_BYTES = 15 * 1024 * 1024;

export const R2_PUT_EXPIRES_SECONDS = 15 * 60;

export const ALLOWED_IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export type AllowedImageType = keyof typeof ALLOWED_IMAGE_TYPES;

export interface R2Config {
  endpoint: string;
  originalsBucket: string;
  publicBucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

function readConfig(): R2Config | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const endpointOverride = process.env.R2_ENDPOINT?.trim().replace(/\/+$/, "");
  const endpoint =
    endpointOverride ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : "");

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    return null;
  }

  return {
    endpoint,
    originalsBucket: process.env.R2_ORIGINALS_BUCKET?.trim() || "yow-originals",
    publicBucket: process.env.R2_PUBLIC_BUCKET?.trim() || "yow-public",
    accessKeyId,
    secretAccessKey,
  };
}

export function isMediaStorageConfigured(): boolean {
  return readConfig() !== null;
}

function client(config: R2Config): AwsClient {
  return new AwsClient({
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    service: "s3",
    region: "auto",
    retries: 1,
  });
}

function objectUrl(config: R2Config, bucket: string, key: string): URL {
  const cleanKey = key.replace(/^\/+/, "");

  return new URL(
    `${config.endpoint}/${encodeURIComponent(bucket)}/${cleanKey
      .split("/")
      .map((part) => encodeURIComponent(part))
      .join("/")}`,
  );
}

/** Random, non-guessable original key; the extension is cosmetic only. */
export function buildOriginalKey(
  listingId: string,
  id: string,
  contentType: AllowedImageType,
): string {
  return `${ORIGINAL_PREFIX}${listingId}/${id}.${ALLOWED_IMAGE_TYPES[contentType]}`;
}

export function extensionForContentType(
  contentType: string,
): AllowedImageType | null {
  return (Object.keys(ALLOWED_IMAGE_TYPES) as AllowedImageType[]).includes(
    contentType as AllowedImageType,
  )
    ? (contentType as AllowedImageType)
    : null;
}

/**
 * Detect JPEG/PNG/WebP from the first bytes, never from the extension or the
 * client-supplied MIME type. SVG and every other format is rejected.
 */
export function detectImageContentType(
  bytes: Uint8Array,
): AllowedImageType | null {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export interface PresignedUpload {
  url: string;
  key: string;
  expiresInSeconds: number;
}

/** Presign a single-object PUT into the private originals bucket. */
export async function presignOriginalPut(
  key: string,
  contentType: AllowedImageType,
): Promise<PresignedUpload> {
  const config = readConfig();

  if (!config) {
    throw new Error("R2 media storage is not configured.");
  }

  const url = objectUrl(config, config.originalsBucket, key);

  url.searchParams.set("X-Amz-Expires", String(R2_PUT_EXPIRES_SECONDS));

  const signed = await client(config).sign(url, {
    method: "PUT",
    headers: { "content-type": contentType },
    aws: { signQuery: true },
  });

  return {
    url: signed.url,
    key,
    expiresInSeconds: R2_PUT_EXPIRES_SECONDS,
  };
}

/** Read a private original; the caller checks the size cap as well. */
export async function getOriginalObject(key: string): Promise<Uint8Array> {
  const config = readConfig();

  if (!config) {
    throw new Error("R2 media storage is not configured.");
  }

  const response = await client(config).fetch(
    objectUrl(config, config.originalsBucket, key),
    { method: "GET" },
  );

  if (!response.ok) {
    throw new Error(`Reading the original failed (${response.status}).`);
  }

  const declared = Number(response.headers.get("content-length") ?? "0");

  if (declared > R2_MAX_ORIGINAL_BYTES) {
    throw new Error("The original exceeds the 15 MB limit.");
  }

  const bytes = new Uint8Array(await response.arrayBuffer());

  if (bytes.byteLength > R2_MAX_ORIGINAL_BYTES) {
    throw new Error("The original exceeds the 15 MB limit.");
  }

  return bytes;
}

/** Upload one public derivative with immutable cache metadata. */
export async function putPublicObject(
  key: string,
  body: Uint8Array,
  contentType: string,
): Promise<void> {
  const config = readConfig();

  if (!config) {
    throw new Error("R2 media storage is not configured.");
  }

  const response = await client(config).fetch(
    objectUrl(config, config.publicBucket, key),
    {
      method: "PUT",
      // Node 22 accepts a Uint8Array body; the DOM BodyInit type is stricter.
      body: body as unknown as BodyInit,
      headers: {
        "content-type": contentType,
        "cache-control": "public, max-age=31536000, immutable",
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Uploading a derivative failed (${response.status}).`);
  }
}

/** Upload one private original. These objects are never served publicly. */
export async function putOriginalObject(
  key: string,
  body: Uint8Array,
  contentType: string,
): Promise<void> {
  const config = readConfig();

  if (!config) {
    throw new Error("R2 media storage is not configured.");
  }

  const response = await client(config).fetch(
    objectUrl(config, config.originalsBucket, key),
    {
      method: "PUT",
      body: body as unknown as BodyInit,
      headers: {
        "content-type": contentType,
        "cache-control": "private, max-age=0",
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Uploading an original failed (${response.status}).`);
  }
}

/** Remove one private original, e.g. the raw upload after compression. */
export async function deleteOriginalObject(key: string): Promise<void> {
  const config = readConfig();

  if (!config) {
    return;
  }

  await deleteObject(config, config.originalsBucket, key);
}

async function deleteObject(
  config: R2Config,
  bucket: string,
  key: string,
): Promise<void> {
  const response = await client(config).fetch(objectUrl(config, bucket, key), {
    method: "DELETE",
  });

  if (!response.ok && response.status !== 404) {
    throw new Error(`Deleting an object failed (${response.status}).`);
  }
}

/** Every width/format key that shares a stored derivative's base name. */
export function siblingDerivativeKeys(storageKey: string): string[] {
  const base = baseMediaKey(storageKey).replace(
    /\.(?:avif|webp|jpe?g|png)$/i,
    "",
  );
  const keys: string[] = [];

  for (const width of IMAGE_WIDTHS as readonly ImageWidth[]) {
    for (const format of IMAGE_FORMATS as readonly ImageFormat[]) {
      keys.push(`${base}-${width}.${format}`);
    }
  }

  return keys;
}

/**
 * Best-effort removal of a deleted video's MP4 and poster derivatives.
 */
export async function deleteVideoObjects(video: {
  storageKey: string;
  posterKey: string;
}): Promise<void> {
  const config = readConfig();

  if (!config) {
    return;
  }

  await deleteObject(config, config.publicBucket, video.storageKey);

  for (const key of siblingDerivativeKeys(video.posterKey)) {
    await deleteObject(config, config.publicBucket, key);
  }
}

/**
 * Best-effort removal of a deleted photo's public derivatives and private
 * original. Versioning on the originals bucket keeps a bad delete recoverable.
 */
export async function deleteImageObjects(image: {
  storageKey: string | null;
  originalKey: string | null;
}): Promise<void> {
  const config = readConfig();

  if (!config) {
    return;
  }

  const keys = image.storageKey ? siblingDerivativeKeys(image.storageKey) : [];

  for (const key of keys) {
    await deleteObject(config, config.publicBucket, key);
  }

  if (image.originalKey) {
    await deleteObject(config, config.originalsBucket, image.originalKey);
  }
}
