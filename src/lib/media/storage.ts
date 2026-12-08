import "server-only";

import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import {
  deleteImageObjects as deleteR2ImageObjects,
  deleteOriginalObject as deleteR2OriginalObject,
  deleteVideoObjects as deleteR2VideoObjects,
  getOriginalObject as getR2OriginalObject,
  isMediaStorageConfigured as isR2Configured,
  putOriginalObject as putR2OriginalObject,
  putPublicObject as putR2PublicObject,
} from "./r2";

/**
 * Media storage dispatch (YOW-0015 follow-up).
 *
 * Production uses R2. Local development without R2 credentials falls back to
 * the filesystem so the upload button works: originals go under `.data/media`
 * (private) and derivatives under `public/uploads` (served by Next dev). The
 * local path is disabled in production.
 */

const LOCAL_ROOT = path.resolve(".data/media");
const LOCAL_PUBLIC_ROOT = path.resolve("public/uploads");
const SAFE_KEY = /^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/;

export function isLocalMediaStorageEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production" ||
    process.env.MEDIA_LOCAL_STORAGE === "true"
  );
}

/** True when either R2 or the local dev fallback can accept an upload. */
export function isMediaUploadConfigured(): boolean {
  return isR2Configured() || isLocalMediaStorageEnabled();
}

export function buildLocalUploadUrl(key: string): string {
  return `/api/admin/media/local-upload?key=${encodeURIComponent(key)}`;
}

export function isSafeMediaKey(key: string): boolean {
  return (
    SAFE_KEY.test(key) &&
    !key.split("/").some((part) => part === ".." || part === ".")
  );
}

function originalPath(key: string): string {
  if (!key.startsWith("originals/") || !isSafeMediaKey(key)) {
    throw new Error("Invalid original media key.");
  }

  return path.join(LOCAL_ROOT, key);
}

function publicPath(key: string): string {
  if (!isSafeMediaKey(key)) {
    throw new Error("Invalid public media key.");
  }

  return path.join(LOCAL_PUBLIC_ROOT, key);
}

async function writeLocalFile(
  filePath: string,
  bytes: Uint8Array,
): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, bytes);
}

export async function writeLocalOriginal(
  key: string,
  bytes: Uint8Array,
): Promise<void> {
  await writeLocalFile(originalPath(key), bytes);
}

export async function readOriginalObject(key: string): Promise<Uint8Array> {
  if (isR2Configured()) {
    return getR2OriginalObject(key);
  }

  return new Uint8Array(await readFile(originalPath(key)));
}

export async function putOriginalObject(
  key: string,
  body: Uint8Array,
  contentType: string,
): Promise<void> {
  if (isR2Configured()) {
    await putR2OriginalObject(key, body, contentType);

    return;
  }

  await writeLocalOriginal(key, body);
}

export async function deleteOriginalObject(key: string): Promise<void> {
  if (isR2Configured()) {
    await deleteR2OriginalObject(key);

    return;
  }

  await unlink(originalPath(key)).catch(() => {});
}

export async function putPublicObject(
  key: string,
  body: Uint8Array,
  contentType: string,
): Promise<void> {
  if (isR2Configured()) {
    await putR2PublicObject(key, body, contentType);

    return;
  }

  // Content type lives in the file name for local derivatives; Next serves the
  // correct type from the extension.
  await writeLocalFile(publicPath(key), body);
}

export async function deleteImageObjects(image: {
  storageKey: string | null;
  originalKey: string | null;
}): Promise<void> {
  if (isR2Configured()) {
    await deleteR2ImageObjects(image);

    return;
  }

  if (image.storageKey) {
    const base = image.storageKey.replace(/-\d+\.(?:avif|webp)$/i, "");

    for (const width of [400, 800, 1200, 1600]) {
      for (const extension of ["avif", "webp"]) {
        await unlink(publicPath(`${base}-${width}.${extension}`)).catch(
          () => {},
        );
      }
    }
  }

  if (image.originalKey) {
    await unlink(originalPath(image.originalKey)).catch(() => {});
  }
}

const BLOG_COVER_KEY = /^blog\/([a-f0-9]{16})-\d+\.(?:avif|webp)$/;

/**
 * Remove a blog cover's public derivatives and private original.
 *
 * The original is archived at `originals/blog/<hash>` (no extension), so it can
 * be derived from the public `blog/<hash>-<width>.<format>` key. Local fixture
 * paths and absolute URLs are left alone.
 */
export async function deleteBlogCoverObjects(coverKey: string): Promise<void> {
  const key = coverKey.trim();
  const match = key.match(BLOG_COVER_KEY);

  if (!match) {
    return;
  }

  await deleteImageObjects({
    storageKey: key,
    originalKey: `originals/blog/${match[1]}`,
  });
}

export async function deleteVideoObjects(video: {
  storageKey: string;
  posterKey: string;
}): Promise<void> {
  if (isR2Configured()) {
    await deleteR2VideoObjects(video);

    return;
  }

  await unlink(publicPath(video.storageKey)).catch(() => {});

  const base = video.posterKey.replace(/-\d+\.(?:avif|webp)$/i, "");

  for (const width of [400, 800, 1200, 1600]) {
    for (const extension of ["avif", "webp"]) {
      await unlink(publicPath(`${base}-${width}.${extension}`)).catch(() => {});
    }
  }
}
