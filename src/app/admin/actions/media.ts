"use server";

import { z } from "zod";

import { adminGuard, isAdminGuardFailure } from "@/lib/admin/server-helpers";
import { getAdminRepository } from "@/lib/admin/repository";
import type { AdminActionFailure } from "@/lib/admin/types";
import {
  buildOriginalKey,
  extensionForContentType,
  isMediaStorageConfigured,
  presignOriginalPut,
} from "@/lib/media/r2";

/**
 * Presign one private original upload (YOW-0015).
 *
 * The browser gets a short-lived PUT URL for a random key in `yow-originals`;
 * it can never write to the public bucket. The processing route validates the
 * actual bytes before anything becomes public.
 */

export interface UploadRequestSuccess {
  ok: true;
  jobId: string;
  uploadUrl: string;
  key: string;
  expiresInSeconds: number;
}

export async function requestUploadAction(
  listingId: string,
  contentType: string,
): Promise<UploadRequestSuccess | AdminActionFailure> {
  const guard = await adminGuard();

  if (isAdminGuardFailure(guard)) {
    return guard;
  }

  if (!isMediaStorageConfigured()) {
    return {
      ok: false,
      code: "config",
      message: guard.t.photos.uploadUnavailable,
    };
  }

  const mediaType = extensionForContentType(contentType);

  if (!mediaType) {
    return {
      ok: false,
      code: "validation",
      message: guard.t.photos.mimeRejected,
    };
  }

  if (!z.uuid().safeParse(listingId).success) {
    return {
      ok: false,
      code: "notFound",
      message: guard.t.common.notFound,
    };
  }

  const repository = getAdminRepository();
  const listing = await repository.getById(listingId);

  if (!listing) {
    return {
      ok: false,
      code: "notFound",
      message: guard.t.common.notFound,
    };
  }

  const key = buildOriginalKey(listing.id, crypto.randomUUID(), mediaType);
  const job = await repository.createMediaJob(listing.id, key);

  try {
    const presigned = await presignOriginalPut(key, mediaType);

    return {
      ok: true,
      jobId: job.id,
      uploadUrl: presigned.url,
      key: presigned.key,
      expiresInSeconds: presigned.expiresInSeconds,
    };
  } catch (error) {
    console.error("[admin] presign failed", error);
    await repository.markMediaJob(job.id, "failed", "presign_failed");

    return {
      ok: false,
      code: "config",
      message: guard.t.photos.uploadUnavailable,
    };
  }
}
