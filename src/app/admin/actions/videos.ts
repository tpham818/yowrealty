"use server";

import { z } from "zod";

import {
  adminGuard,
  isAdminGuardFailure,
} from "@/lib/admin/server-helpers";
import { getAdminRepository } from "@/lib/admin/repository";
import type { AdminActionResult } from "@/lib/admin/types";
import { revalidateListings } from "@/lib/listings/revalidate";
import { deleteVideoObjects } from "@/lib/media/storage";

/**
 * Video metadata management for the listing editor (YOW-0024).
 *
 * Uploads and transcoding stay offline in the staff media pipeline because
 * ffmpeg cannot run reliably in a Vercel function. The editor can reorder,
 * retitle, preview and delete imported videos; every mutation revalidates the
 * public listing.
 */

const idSchema = z.uuid();
const titleSchema = z.string().trim().max(160);

async function revalidateVideo(listingId: string): Promise<void> {
  try {
    const listing = await getAdminRepository().getById(listingId);

    if (listing) {
      await revalidateListings({ slug: listing.slug });
    }
  } catch (error) {
    console.error("[admin] video revalidation failed", error);
  }
}

export async function updateVideoTitlesAction(
  id: string,
  titleVi: string,
  titleEn: string,
): Promise<AdminActionResult<{ id: string }>> {
  const guard = await adminGuard();

  if (isAdminGuardFailure(guard)) {
    return guard;
  }

  if (
    !idSchema.safeParse(id).success ||
    !titleSchema.safeParse(titleVi).success ||
    !titleSchema.safeParse(titleEn).success
  ) {
    return {
      ok: false,
      code: "validation",
      message: guard.t.videos.invalid,
    };
  }

  const repository = getAdminRepository();
  const video = await repository.updateVideoTitles(id, titleVi, titleEn);

  if (!video) {
    return {
      ok: false,
      code: "notFound",
      message: guard.t.common.notFound,
    };
  }

  await revalidateVideo(video.listingId);

  return { ok: true, data: { id: video.id } };
}

export async function moveVideoAction(
  id: string,
  direction: "up" | "down",
): Promise<AdminActionResult<{ id: string }>> {
  const guard = await adminGuard();

  if (isAdminGuardFailure(guard)) {
    return guard;
  }

  if (!idSchema.safeParse(id).success) {
    return {
      ok: false,
      code: "validation",
      message: guard.t.videos.invalid,
    };
  }

  const repository = getAdminRepository();
  const video = await repository.getVideo(id);

  if (!video) {
    return {
      ok: false,
      code: "notFound",
      message: guard.t.common.notFound,
    };
  }

  const moved = await repository.moveVideo(id, direction);

  if (!moved) {
    return {
      ok: false,
      code: "validation",
      message: guard.t.videos.cannotMove,
    };
  }

  await revalidateVideo(video.listingId);

  return { ok: true, data: { id } };
}

export async function deleteVideoAction(
  id: string,
): Promise<AdminActionResult<{ id: string }>> {
  const guard = await adminGuard();

  if (isAdminGuardFailure(guard)) {
    return guard;
  }

  if (!idSchema.safeParse(id).success) {
    return {
      ok: false,
      code: "validation",
      message: guard.t.videos.invalid,
    };
  }

  const repository = getAdminRepository();
  const video = await repository.getVideo(id);

  if (!video) {
    return {
      ok: false,
      code: "notFound",
      message: guard.t.common.notFound,
    };
  }

  const shared = await repository.isVideoSourceShared(video);
  const deleted = await repository.deleteVideo(id);

  if (!deleted) {
    return {
      ok: false,
      code: "notFound",
      message: guard.t.common.notFound,
    };
  }

  if (!shared) {
    try {
      await deleteVideoObjects(deleted);
    } catch (error) {
      // The row is gone; orphaned objects are cheaper than a failed delete.
      console.error("[admin] video object cleanup failed", error);
    }
  }

  await revalidateVideo(video.listingId);

  return { ok: true, data: { id } };
}
