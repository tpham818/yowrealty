import { NextResponse } from "next/server";
import { z } from "zod";

import { isAdminSessionValid, isSameOrigin } from "@/lib/admin/auth";
import { getAdminRepository } from "@/lib/admin/repository";
import { consumeMediaUpload } from "@/lib/admin/upload-limit";
import { getClientIp } from "@/lib/contact/ip";
import { revalidateListings } from "@/lib/listings/revalidate";
import { processPhoto } from "@/lib/media/processing";
import {
  detectImageContentType,
  getOriginalObject,
  isMediaStorageConfigured,
  putPublicObject,
} from "@/lib/media/r2";

/**
 * One Node.js invocation per uploaded photo (YOW-0015).
 *
 * The browser PUTs the original straight to the private R2 bucket using a
 * presigned URL, then calls this route with the media job id. The route verifies
 * the admin session and Origin, checks the bytes by magic number, generates the
 * derivatives with `sharp`, uploads them and only then inserts the public
 * `listing_images` row. A failure flips the job to `failed` and leaves no
 * broken image behind.
 */

export const maxDuration = 60;

const bodySchema = z.object({ jobId: z.uuid() });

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

  if (!isMediaStorageConfigured()) {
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

  const repository = getAdminRepository();
  const job = await repository.getMediaJob(parsed.data.jobId);

  if (!job) {
    return json({ error: "notFound" }, 404);
  }

  // Idempotent: a retried request after success just reports the same state.
  if (job.status === "ready") {
    return json({ status: "ready" });
  }

  const listing = await repository.getById(job.listingId);

  if (!listing) {
    await repository.markMediaJob(job.id, "failed", "listing_missing");

    return json({ error: "notFound" }, 404);
  }

  const claimed = await repository.claimMediaJob(job.id);

  if (!claimed) {
    return json({ error: "processing" }, 409);
  }

  try {
    const original = await getOriginalObject(job.originalKey);
    const contentType = detectImageContentType(original);

    if (!contentType) {
      await repository.markMediaJob(job.id, "failed", "unsupported_type");

      return json({ error: "mime" }, 422);
    }

    const processed = await processPhoto(original, listing.slug);

    for (const derivative of processed.derivatives) {
      await putPublicObject(
        derivative.key,
        derivative.body,
        derivative.contentType,
      );
    }

    const image = await repository.insertImage(listing.id, {
      storageKey: processed.storageKey,
      originalKey: job.originalKey,
      width: processed.width,
      height: processed.height,
      blurDataUrl: processed.blurDataUrl,
    });

    await repository.markMediaJob(job.id, "ready");

    try {
      await revalidateListings({ slug: listing.slug });
    } catch (error) {
      console.error("[admin] media revalidation failed", error);
    }

    return json({ status: "ready", imageId: image.id });
  } catch (error) {
    console.error("[admin] media processing failed", error);
    await repository.markMediaJob(job.id, "failed", "processing_failed");

    return json({ error: "processing" }, 422);
  }
}
