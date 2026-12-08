import { NextResponse } from "next/server";
import { z } from "zod";

import { isAdminSessionValid, isSameOrigin } from "@/lib/admin/auth";
import { consumeMediaUpload } from "@/lib/admin/upload-limit";
import { getClientIp } from "@/lib/contact/ip";
import { mediaContentHash, processPhoto } from "@/lib/media/processing";
import { detectImageContentType } from "@/lib/media/r2";
import {
  deleteOriginalObject,
  isMediaUploadConfigured,
  isSafeMediaKey,
  putOriginalObject,
  putPublicObject,
  readOriginalObject,
} from "@/lib/media/storage";

/**
 * Process one uploaded blog cover.
 *
 * The browser uploads to the private originals bucket under `originals/blog/`,
 * then posts the key here. This route validates the bytes and writes optimized
 * derivatives to the separate public `blog/` folder. The private original is
 * retained so a retry can reprocess the same upload. The returned key is stored
 * on `blog_posts.cover_image_url` and resolved through the media CDN at read
 * time.
 */

export const maxDuration = 60;

const BLOG_ORIGINAL_PREFIX = "originals/blog/";

const bodySchema = z.object({
  key: z
    .string()
    .trim()
    .startsWith(BLOG_ORIGINAL_PREFIX)
    .refine(isSafeMediaKey),
});

function json(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!(await isAdminSessionValid()) || !isSameOrigin(request.headers)) {
    return json({ error: "unauthorized" }, 401);
  }

  const ip = getClientIp(request.headers);

  if (!consumeMediaUpload(ip)) {
    return json({ error: "rate" }, 429);
  }

  if (!isMediaUploadConfigured()) {
    return json({ error: "config" }, 503);
  }

  let raw: unknown;

  try {
    raw = await request.json();
  } catch {
    return json({ error: "validation" }, 400);
  }

  const parsed = bodySchema.safeParse(raw);

  if (!parsed.success) {
    return json({ error: "validation" }, 400);
  }

  const originalKey = parsed.data.key;

  try {
    const original = await readOriginalObject(originalKey);
    const contentType = detectImageContentType(original);

    if (!contentType) {
      return json({ error: "mime" }, 422);
    }

    const processed = await processPhoto(original, { prefix: "blog" });

    for (const derivative of processed.derivatives) {
      await putPublicObject(
        derivative.key,
        derivative.body,
        derivative.contentType,
      );
    }

    // Archive the original under the deterministic content hash so replacing
    // or deleting the post can clean it up together with the derivatives.
    try {
      const archivedKey = `originals/blog/${mediaContentHash(original)}`;

      await putOriginalObject(archivedKey, original, contentType);

      if (archivedKey !== originalKey) {
        await deleteOriginalObject(originalKey);
      }
    } catch (error) {
      // The public image is already usable; a missing archive only affects a
      // future reprocess, so do not fail the upload.
      console.error("[admin] blog cover original archive failed", error);
    }

    return json({ status: "ready", key: processed.storageKey });
  } catch (error) {
    console.error("[admin] blog cover processing failed", error);

    return json({ error: "processing" }, 422);
  }
}
