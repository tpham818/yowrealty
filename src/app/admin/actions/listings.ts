"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import type { AdminFormState } from "@/lib/admin/action-types";
import {
  adminGuard,
  fieldErrorMessages,
  genericFailure,
  isAdminGuardFailure,
  publishProblemMessages,
  toFormFailure,
  validationMessage,
} from "@/lib/admin/server-helpers";
import { getAdminRepository } from "@/lib/admin/repository";
import {
  fieldIssues,
  floorPlansInputSchema,
  getPublishProblems,
  imageAltSchema,
  listingInputSchema,
  parseListingFormData,
  slugify,
  uniqueSlug,
} from "@/lib/admin/validation";
import { revalidateListings } from "@/lib/listings/revalidate";
import { deleteImageObjects } from "@/lib/media/r2";

/**
 * Listing write Server Actions (YOW-0015).
 *
 * Every action re-checks the signed session and Origin, validates the whole
 * payload with zod, uses `version` for optimistic concurrency, records an audit
 * entry, and then refreshes caches. Drafts and archives never touch public
 * routes until the transition succeeds.
 */

function text(formData: FormData, name: string): string {
  const value = formData.get(name);

  return typeof value === "string" ? value : "";
}

async function refreshListing(
  listingId: string,
  previousSlug?: string,
): Promise<void> {
  try {
    const listing = await getAdminRepository().getById(listingId);

    if (!listing) {
      return;
    }

    await revalidateListings({ slug: listing.slug });

    if (previousSlug && previousSlug !== listing.slug) {
      await revalidateListings({ slug: previousSlug });
    }
  } catch (error) {
    // A cache refresh failure must not make a successful write look failed.
    console.error("[admin] listing revalidation failed", error);
  }
}

export async function saveListingAction(
  _previousState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const guard = await adminGuard();

  if (isAdminGuardFailure(guard)) {
    return toFormFailure(guard);
  }

  const parsed = listingInputSchema.safeParse(parseListingFormData(formData));

  if (!parsed.success) {
    return {
      status: "error",
      message: guard.t.common.error,
      fieldErrors: fieldErrorMessages(guard.t, fieldIssues(parsed.error)),
    };
  }

  const input = parsed.data;
  const repository = getAdminRepository();
  const before = input.id ? await repository.getById(input.id) : null;

  if (input.id && !before) {
    return {
      status: "error",
      message: guard.t.common.notFound,
      fieldErrors: {},
    };
  }

  const taken = await repository.takenSlugs();

  if (before) {
    taken.delete(before.slug);
  }

  const requested = input.slug || slugify(input.titleVi || input.titleEn || "");
  let slug = requested;

  if (taken.has(requested)) {
    if (input.slug) {
      return {
        status: "error",
        message: guard.t.common.error,
        fieldErrors: { slug: validationMessage(guard.t, "duplicateSlug") },
      };
    }

    slug = uniqueSlug(requested, taken);
  }

  if (before) {
    const result = await repository.update(
      before.id,
      input.version,
      input,
      slug,
    );

    if (result.status === "conflict") {
      return {
        status: "error",
        message: guard.t.common.versionConflict,
        fieldErrors: {},
      };
    }

    if (result.status === "notFound") {
      return {
        status: "error",
        message: guard.t.common.notFound,
        fieldErrors: {},
      };
    }

    await refreshListing(result.listing.id, before.slug);

    return {
      status: "success",
      message: guard.t.editor.savedChanges,
      fieldErrors: {},
      version: result.listing.version,
    };
  }

  let created;

  try {
    created = await repository.create(input, slug);
  } catch (error) {
    if (error instanceof Error && /unique|duplicate/i.test(error.message)) {
      return {
        status: "error",
        message: guard.t.common.error,
        fieldErrors: { slug: validationMessage(guard.t, "duplicateSlug") },
      };
    }

    console.error("[admin] create listing failed", error);

    return toFormFailure(genericFailure(guard.t));
  }

  await refreshListing(created.id);

  redirect(`/admin/listings/${created.id}`);
}

async function transition(
  formData: FormData,
  target: "published" | "draft" | "archived",
): Promise<AdminFormState> {
  const guard = await adminGuard();

  if (isAdminGuardFailure(guard)) {
    return toFormFailure(guard);
  }

  const id = text(formData, "id");
  const version = Number(text(formData, "version"));
  const repository = getAdminRepository();
  const listing = await repository.getById(id);

  if (!listing) {
    return {
      status: "error",
      message: guard.t.common.notFound,
      fieldErrors: {},
    };
  }

  if (!Number.isInteger(version) || version < 1) {
    return {
      status: "error",
      message: guard.t.common.versionConflict,
      fieldErrors: {},
    };
  }

  if (target === "published") {
    const problems = getPublishProblems(listing);

    if (problems.length > 0) {
      return {
        status: "error",
        message: guard.t.publish.problems.generic,
        fieldErrors: {},
        problems: publishProblemMessages(guard.t, problems),
      };
    }
  }

  const result = await repository.updateStatus(id, version, target);

  if (result.status === "conflict") {
    return {
      status: "error",
      message: guard.t.common.versionConflict,
      fieldErrors: {},
    };
  }

  if (result.status === "notFound") {
    return {
      status: "error",
      message: guard.t.common.notFound,
      fieldErrors: {},
    };
  }

  await refreshListing(result.listing.id);

  const messages = {
    published: guard.t.editor.savedChanges,
    draft: guard.t.editor.savedChanges,
    archived: guard.t.editor.savedChanges,
  } as const;

  return {
    status: "success",
    message: messages[target],
    fieldErrors: {},
    version: result.listing.version,
  };
}

export async function publishListingAction(
  _previousState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  return transition(formData, "published");
}

export async function unpublishListingAction(
  _previousState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  return transition(formData, "draft");
}

export async function archiveListingAction(
  _previousState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  return transition(formData, "archived");
}

export async function duplicateListingAction(
  _previousState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const guard = await adminGuard();

  if (isAdminGuardFailure(guard)) {
    return toFormFailure(guard);
  }

  const id = text(formData, "id");
  const repository = getAdminRepository();
  const source = await repository.getById(id);

  if (!source) {
    return {
      status: "error",
      message: guard.t.common.notFound,
      fieldErrors: {},
    };
  }

  const taken = await repository.takenSlugs();
  const slug = uniqueSlug(`${source.slug}-copy`, taken);
  let created;

  try {
    created = await repository.duplicate(source.id, slug);
  } catch (error) {
    console.error("[admin] duplicate listing failed", error);

    return toFormFailure(genericFailure(guard.t));
  }

  if (!created) {
    return {
      status: "error",
      message: guard.t.common.notFound,
      fieldErrors: {},
    };
  }

  await refreshListing(created.id);

  redirect(`/admin/listings/${created.id}`);
}

export async function saveFloorPlansAction(
  _previousState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const guard = await adminGuard();

  if (isAdminGuardFailure(guard)) {
    return toFormFailure(guard);
  }

  const id = text(formData, "id");
  const version = Number(text(formData, "version"));
  let raw: unknown;

  try {
    raw = JSON.parse(text(formData, "plans") || "[]");
  } catch {
    return {
      status: "error",
      message: validationMessage(guard.t, "invalidJson"),
      fieldErrors: { plans: validationMessage(guard.t, "invalidJson") },
    };
  }

  const parsed = floorPlansInputSchema.safeParse(raw);

  if (!parsed.success) {
    return {
      status: "error",
      message: guard.t.floorPlans.invalid,
      fieldErrors: { plans: guard.t.floorPlans.invalid },
    };
  }

  const repository = getAdminRepository();
  const listing = await repository.getById(id);

  if (!listing) {
    return {
      status: "error",
      message: guard.t.common.notFound,
      fieldErrors: {},
    };
  }

  if (listing.listingType !== "building") {
    return {
      status: "error",
      message: guard.t.floorPlans.invalid,
      fieldErrors: {},
    };
  }

  const result = await repository.replaceFloorPlans(id, version, parsed.data);

  if (result.status === "conflict") {
    return {
      status: "error",
      message: guard.t.common.versionConflict,
      fieldErrors: {},
    };
  }

  if (result.status === "notFound") {
    return {
      status: "error",
      message: guard.t.common.notFound,
      fieldErrors: {},
    };
  }

  await refreshListing(id);

  return {
    status: "success",
    message: guard.t.floorPlans.saved,
    fieldErrors: {},
    version: result.listing.version,
  };
}

export async function saveImageAltsAction(
  _previousState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const guard = await adminGuard();

  if (isAdminGuardFailure(guard)) {
    return toFormFailure(guard);
  }

  const listingId = text(formData, "id");
  let raw: unknown;

  try {
    raw = JSON.parse(text(formData, "images") || "[]");
  } catch {
    return {
      status: "error",
      message: validationMessage(guard.t, "invalidJson"),
      fieldErrors: {},
    };
  }

  const parsed = z.array(imageAltSchema).max(200).safeParse(raw);

  if (!parsed.success) {
    return {
      status: "error",
      message: guard.t.common.error,
      fieldErrors: { images: guard.t.common.error },
    };
  }

  const repository = getAdminRepository();

  for (const image of parsed.data) {
    await repository.updateImageAlt(image.id, image.altVi, image.altEn);
  }

  await refreshListing(listingId);

  return {
    status: "success",
    message: guard.t.photos.saved,
    fieldErrors: {},
  };
}

export async function setCoverImageAction(
  _previousState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const guard = await adminGuard();

  if (isAdminGuardFailure(guard)) {
    return toFormFailure(guard);
  }

  const listingId = text(formData, "id");
  const imageId = text(formData, "imageId");
  const image = await getAdminRepository().setCoverImage(imageId);

  if (!image) {
    return {
      status: "error",
      message: guard.t.common.notFound,
      fieldErrors: {},
    };
  }

  await refreshListing(listingId);

  return { status: "success", message: guard.t.photos.saved, fieldErrors: {} };
}

export async function moveImageAction(
  _previousState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const guard = await adminGuard();

  if (isAdminGuardFailure(guard)) {
    return toFormFailure(guard);
  }

  const listingId = text(formData, "id");
  const imageId = text(formData, "imageId");
  const direction = text(formData, "direction") === "up" ? "up" : "down";
  const moved = await getAdminRepository().moveImage(imageId, direction);

  if (!moved) {
    return { status: "success", message: null, fieldErrors: {} };
  }

  await refreshListing(listingId);

  return { status: "success", message: guard.t.photos.saved, fieldErrors: {} };
}

export async function deleteImageAction(
  _previousState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const guard = await adminGuard();

  if (isAdminGuardFailure(guard)) {
    return toFormFailure(guard);
  }

  const listingId = text(formData, "id");
  const imageId = text(formData, "imageId");
  const deleted = await getAdminRepository().deleteImage(imageId);

  if (!deleted) {
    return {
      status: "error",
      message: guard.t.common.notFound,
      fieldErrors: {},
    };
  }

  try {
    // A duplicated listing references the same immutable R2 objects; never
    // delete bytes another row still uses.
    if (!(await getAdminRepository().isImageSourceShared(deleted))) {
      await deleteImageObjects(deleted);
    }
  } catch (error) {
    console.error("[admin] media cleanup failed", error);
  }

  await refreshListing(listingId);

  return { status: "success", message: guard.t.photos.saved, fieldErrors: {} };
}
