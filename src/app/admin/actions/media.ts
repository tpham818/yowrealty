"use server";

import { z } from "zod";

import { adminGuard, isAdminGuardFailure } from "@/lib/admin/server-helpers";
import { getAdminRepository } from "@/lib/admin/repository";
import type { AdminActionFailure } from "@/lib/admin/types";
import {
  ALLOWED_IMAGE_TYPES,
  buildOriginalKey,
  extensionForContentType,
  isMediaStorageConfigured as isR2Configured,
  presignOriginalPut,
} from "@/lib/media/r2";
import {
  buildLocalUploadUrl,
  isMediaUploadConfigured,
} from "@/lib/media/storage";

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

export interface BlogCoverUploadRequest {
  ok: true;
  uploadUrl: string;
  key: string;
  expiresInSeconds: number;
}

export async function requestUploadAction(
  listingId: string,
  contentType: string,
  unitId?: string | null,
): Promise<UploadRequestSuccess | AdminActionFailure> {
  const guard = await adminGuard();

  if (isAdminGuardFailure(guard)) {
    return guard;
  }

  if (!isMediaUploadConfigured()) {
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

  if (unitId && !listing.units.some((unit) => unit.id === unitId)) {
    return {
      ok: false,
      code: "notFound",
      message: guard.t.common.notFound,
    };
  }

  const key = buildOriginalKey(listing.id, crypto.randomUUID(), mediaType);
  const job = await repository.createMediaJob(listing.id, key, unitId ?? null);

  try {
    if (isR2Configured()) {
      const presigned = await presignOriginalPut(key, mediaType);

      return {
        ok: true,
        jobId: job.id,
        uploadUrl: presigned.url,
        key: presigned.key,
        expiresInSeconds: presigned.expiresInSeconds,
      };
    }

    return {
      ok: true,
      jobId: job.id,
      uploadUrl: buildLocalUploadUrl(key),
      key,
      expiresInSeconds: 15 * 60,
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

/**
 * Presign a blog cover upload.
 *
 * Unlike listing photos there is no media job: the cover is a single image and
 * its final storage key is stored on the blog post. The processing route
 * validates that the key lives under `originals/blog/`.
 */
export async function requestBlogCoverUploadAction(
  contentType: string,
): Promise<BlogCoverUploadRequest | AdminActionFailure> {
  const guard = await adminGuard();

  if (isAdminGuardFailure(guard)) {
    return guard;
  }

  if (!isMediaUploadConfigured()) {
    return {
      ok: false,
      code: "config",
      message: guard.t.blog.editor.cover.uploadUnavailable,
    };
  }

  const mediaType = extensionForContentType(contentType);

  if (!mediaType) {
    return {
      ok: false,
      code: "validation",
      message: guard.t.blog.editor.cover.mimeRejected,
    };
  }

  const key = `originals/blog/${crypto.randomUUID()}.${ALLOWED_IMAGE_TYPES[mediaType]}`;

  try {
    if (isR2Configured()) {
      const presigned = await presignOriginalPut(key, mediaType);

      return {
        ok: true,
        uploadUrl: presigned.url,
        key: presigned.key,
        expiresInSeconds: presigned.expiresInSeconds,
      };
    }

    return {
      ok: true,
      uploadUrl: buildLocalUploadUrl(key),
      key,
      expiresInSeconds: 15 * 60,
    };
  } catch (error) {
    console.error("[admin] blog cover presign failed", error);

    return {
      ok: false,
      code: "config",
      message: guard.t.blog.editor.cover.uploadUnavailable,
    };
  }
}
