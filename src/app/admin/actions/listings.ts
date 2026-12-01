"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import type { AdminFormState } from "@/lib/admin/action-types";
import { getAdminRepository } from "@/lib/admin/repository";
import {
  adminGuard,
  fieldErrorMessages,
  genericFailure,
  isAdminGuardFailure,
  publishProblemMessages,
  toFormFailure,
  validationMessage,
} from "@/lib/admin/server-helpers";
import {
  fieldIssues,
  getPublishProblems,
  listingInputSchema,
  listingImagesInputSchema,
  parseListingFormData,
  slugify,
  uniqueSlug,
  unitImagesInputSchema,
  unitsInputSchema,
  type ListingImageInput,
  type UnitImagesInput,
  type UnitInput,
} from "@/lib/admin/validation";
import { revalidateListings } from "@/lib/listings/revalidate";
import { deleteImageObjects, deleteOriginalObject } from "@/lib/media/storage";

/**
 * The single write path for the listing editor (YOW-0015 follow-up).
 *
 * The whole page is one form: fields, units and photo metadata are all
 * local until the bottom action bar submits. The `intent` button value decides
 * the status transition (`draft`, `save`, `publish`, `unpublish`, `archive`),
 * so publishing always saves exactly what is on screen instead of acting on a
 * stale row.
 */

const intentSchema = z.enum([
  "draft",
  "draft-photos",
  "save",
  "publish",
  "unpublish",
  "archive",
]);
type EditorIntent = z.infer<typeof intentSchema>;

function text(formData: FormData, name: string): string {
  const value = formData.get(name);

  return typeof value === "string" ? value : "";
}

function parseJson(value: string): unknown {
  if (!value.trim()) {
    return [];
  }

  return JSON.parse(value);
}

/** Multiple hidden inputs with the same name, one JSON document each. */
function parseJsonEntries(formData: FormData, name: string): unknown[] {
  return formData.getAll(name).flatMap((value) => {
    if (typeof value !== "string" || !value.trim()) {
      return [];
    }

    return [JSON.parse(value)];
  });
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
    console.error("[admin] listing revalidation failed", error);
  }
}

function savedMessage(
  intent: EditorIntent,
  t: Parameters<typeof genericFailure>[0],
): string {
  switch (intent) {
    case "draft":
    case "draft-photos":
    case "unpublish":
      return t.editor.savedDraft;
    case "publish":
      return t.publish.publishedMessage;
    case "archive":
      return t.publish.archivedMessage;
    case "save":
      return t.editor.savedChanges;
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

  const intentParsed = intentSchema.safeParse(text(formData, "intent"));
  const intent: EditorIntent = intentParsed.success
    ? intentParsed.data
    : "save";
  const parsed = listingInputSchema.safeParse(parseListingFormData(formData));

  if (!parsed.success) {
    return {
      status: "error",
      message: guard.t.common.error,
      fieldErrors: fieldErrorMessages(guard.t, fieldIssues(parsed.error)),
    };
  }

  const input = parsed.data;
  let units: UnitInput[] = [];

  if (input.listingType === "building") {
    let rawUnits: unknown;

    try {
      rawUnits = parseJson(text(formData, "units"));
    } catch {
      return {
        status: "error",
        message: guard.t.units.invalid,
        fieldErrors: { units: validationMessage(guard.t, "invalidJson") },
      };
    }

    const parsedUnits = unitsInputSchema.safeParse(rawUnits);

    if (!parsedUnits.success) {
      const issue = parsedUnits.error.issues[0];
      const unitIndex = typeof issue?.path[0] === "number" ? issue.path[0] : 0;
      const field = typeof issue?.path[1] === "string" ? issue.path[1] : "";
      const fieldLabels: Record<string, string> = {
        name: guard.t.units.name,
        floor: guard.t.units.floor,
        descriptionVi: guard.t.units.descriptionVi,
        descriptionEn: guard.t.units.descriptionEn,
        beds: guard.t.units.beds,
        baths: guard.t.units.baths,
        areaM2: guard.t.units.area,
        priceVnd: guard.t.units.price,
        status: guard.t.units.status,
        ownerType: guard.t.units.ownerType,
        views: guard.t.units.views,
        features: guard.t.units.features,
      };
      const issueCode = issue?.message as keyof typeof guard.t.validation;
      const issueText = guard.t.validation[issueCode] ?? guard.t.units.invalid;
      const message = field
        ? guard.t.units.invalidUnit
            .replace("{unit}", String(unitIndex + 1))
            .replace("{field}", fieldLabels[field] ?? field)
            .replace("{issue}", issueText)
        : guard.t.units.invalid;

      return {
        status: "error",
        message,
        fieldErrors: { units: message },
      };
    }

    units = parsedUnits.data;

    // A unit can only have views that the building itself offers.
    if (
      units.some((unit) =>
        unit.views.some((view) => !input.views.includes(view)),
      )
    ) {
      return {
        status: "error",
        message: guard.t.units.invalid,
        fieldErrors: { units: guard.t.units.invalid },
      };
    }

    const seenNames = new Set<string>();

    for (const unit of units) {
      const key = unit.name.trim().toLowerCase();

      if (seenNames.has(key)) {
        const message = guard.t.units.duplicateName.replace(
          "{name}",
          unit.name,
        );

        return {
          status: "error",
          message,
          fieldErrors: { units: message },
        };
      }

      seenNames.add(key);
    }
  }

  let imageChanges: ListingImageInput[] = [];

  if (input.id) {
    let rawImages: unknown;

    try {
      rawImages = parseJson(text(formData, "images"));
    } catch {
      return {
        status: "error",
        message: guard.t.common.error,
        fieldErrors: { images: validationMessage(guard.t, "invalidJson") },
      };
    }

    const parsedImages = listingImagesInputSchema.safeParse(rawImages);

    if (!parsedImages.success) {
      return {
        status: "error",
        message: guard.t.common.error,
        fieldErrors: { images: guard.t.common.error },
      };
    }

    imageChanges = parsedImages.data;
  }

  let unitImageChanges: UnitImagesInput[] = [];

  if (input.id) {
    let rawUnitImages: unknown[];

    try {
      rawUnitImages = parseJsonEntries(formData, "unitImages");
    } catch {
      return {
        status: "error",
        message: guard.t.units.invalid,
        fieldErrors: { unitImages: validationMessage(guard.t, "invalidJson") },
      };
    }

    const parsedUnitImages = unitImagesInputSchema.safeParse(rawUnitImages);

    if (!parsedUnitImages.success) {
      return {
        status: "error",
        message: guard.t.units.invalid,
        fieldErrors: { unitImages: guard.t.units.invalid },
      };
    }

    unitImageChanges = parsedUnitImages.data;
  }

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

  if (!before) {
    // A new listing cannot publish straight away: photos attach to a saved
    // draft id, so the first step is always an explicit draft.
    if (intent === "publish") {
      return {
        status: "error",
        message: guard.t.editor.createDraftFirst,
        fieldErrors: {},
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

    if (units.length > 0) {
      await repository.replaceUnits(created.id, created.version, units);
    }

    await refreshListing(created.id);
    redirect(
      intent === "draft-photos"
        ? `/admin/listings/${created.id}#photos`
        : `/admin/listings/${created.id}`,
    );
  }

  const result = await repository.update(before.id, input.version, input, slug);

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

  let current = result.listing;

  if (input.listingType === "building") {
    const unitResult = await repository.replaceUnits(
      current.id,
      current.version,
      units,
    );

    if (unitResult.status !== "ok") {
      return {
        status: "error",
        message:
          unitResult.status === "conflict"
            ? guard.t.common.versionConflict
            : guard.t.common.notFound,
        fieldErrors: {},
      };
    }

    current = unitResult.listing;
  }

  const { deleted: buildingDeleted } = await repository.applyImageChanges(
    current.id,
    imageChanges,
  );
  const deleted = [...buildingDeleted];

  // Unit photos are scoped per unit; units omitted above have already cascaded
  // their images through `replaceUnits`.
  const currentUnitIds = new Set(current.units.map((unit) => unit.id));

  for (const entry of unitImageChanges) {
    if (!currentUnitIds.has(entry.unitId)) {
      continue;
    }

    const result = await repository.applyImageChanges(
      current.id,
      entry.images,
      entry.unitId,
    );

    deleted.push(...result.deleted);
  }

  // Removed units cascade their image rows; collect the stored objects so the
  // cleanup below can still delete them.
  for (const unit of before?.units ?? []) {
    if (!currentUnitIds.has(unit.id)) {
      deleted.push(...unit.images);
    }
  }

  for (const image of deleted) {
    try {
      if (!(await repository.isImageSourceShared(image))) {
        await deleteImageObjects(image);
      }
    } catch (error) {
      console.error("[admin] media cleanup failed", error);
    }
  }

  current = (await repository.getById(current.id))!;

  if (intent === "publish") {
    const problems = getPublishProblems(current);

    if (problems.length > 0) {
      await refreshListing(current.id);

      return {
        status: "error",
        message: guard.t.publish.problems.generic,
        fieldErrors: {},
        problems: publishProblemMessages(guard.t, problems),
        version: current.version,
      };
    }
  }

  const targetStatus =
    intent === "publish"
      ? "published"
      : intent === "archive"
        ? "archived"
        : intent === "draft" ||
            intent === "draft-photos" ||
            intent === "unpublish"
          ? "draft"
          : null;

  if (targetStatus && current.status !== targetStatus) {
    const transition = await repository.updateStatus(
      current.id,
      current.version,
      targetStatus,
    );

    if (transition.status === "conflict") {
      return {
        status: "error",
        message: guard.t.common.versionConflict,
        fieldErrors: {},
      };
    }

    if (transition.status === "notFound") {
      return {
        status: "error",
        message: guard.t.common.notFound,
        fieldErrors: {},
      };
    }

    current = transition.listing;
  }

  await refreshListing(current.id, before.slug);

  return {
    status: "success",
    message: savedMessage(intent, guard.t),
    fieldErrors: {},
    version: current.version,
  };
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

/**
 * Permanently remove a listing in any status, including drafts.
 *
 * Image rows, units and media jobs cascade with the listing. Stored
 * objects are cleaned after the delete so the shared-source check sees any
 * other listing that still points at the same file.
 */
export async function deleteListingAction(
  _previousState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const guard = await adminGuard();

  if (isAdminGuardFailure(guard)) {
    return toFormFailure(guard);
  }

  const id = text(formData, "id");
  const repository = getAdminRepository();
  const before = z.uuid().safeParse(id).success
    ? await repository.getById(id)
    : null;

  if (!before) {
    return {
      status: "error",
      message: guard.t.common.notFound,
      fieldErrors: {},
    };
  }

  // Jobs that never produced an image own an original that nothing references.
  const unfinished = await repository.unfinishedMediaJobs(before.id, 100);
  let removed;

  try {
    removed = await repository.remove(before.id);
  } catch (error) {
    console.error("[admin] delete listing failed", error);

    return toFormFailure(genericFailure(guard.t));
  }

  if (!removed) {
    return {
      status: "error",
      message: guard.t.common.notFound,
      fieldErrors: {},
    };
  }

  const removedImages = [
    ...removed.images,
    ...removed.units.flatMap((unit) => unit.images),
  ];

  for (const image of removedImages) {
    try {
      if (!(await repository.isImageSourceShared(image))) {
        await deleteImageObjects(image);
      }
    } catch (error) {
      console.error("[admin] media cleanup failed", error);
    }
  }

  for (const job of unfinished) {
    try {
      await deleteOriginalObject(job.originalKey);
    } catch (error) {
      console.error("[admin] media cleanup failed", error);
    }
  }

  try {
    await revalidateListings({ slug: before.slug });
  } catch (error) {
    console.error("[admin] listing revalidation failed", error);
  }

  // Row actions return to the same filtered list; never redirect off-site.
  const requestedReturnTo = text(formData, "returnTo");
  const returnTo =
    requestedReturnTo === "/admin/listings" ||
    requestedReturnTo.startsWith("/admin/listings?")
      ? requestedReturnTo
      : "/admin/listings";

  redirect(returnTo);
}
