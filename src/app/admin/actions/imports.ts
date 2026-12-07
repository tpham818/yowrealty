"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  archiveImportedListing,
  markImportPostReviewed,
  markImportReviewed,
} from "@/lib/admin/import-repository";
import {
  adminGuard,
  isAdminGuardFailure,
} from "@/lib/admin/server-helpers";
import { revalidateListings } from "@/lib/listings/revalidate";

async function requireAdmin(): Promise<void> {
  const guard = await adminGuard();
  if (isAdminGuardFailure(guard)) {
    redirect("/admin/login");
  }
}

export async function markReviewedAction(formData: FormData): Promise<void> {
  await requireAdmin();

  const parsed = z.uuid().safeParse(formData.get("id"));
  if (!parsed.success) redirect("/admin/queues/import");

  await markImportReviewed(parsed.data);
  revalidatePath("/admin/queues/import");
  redirect("/admin/queues/import");
}

export async function markPostReviewedAction(
  formData: FormData,
): Promise<void> {
  await requireAdmin();

  const parsed = z.uuid().safeParse(formData.get("id"));
  if (!parsed.success) redirect("/admin/queues/import");

  await markImportPostReviewed(parsed.data);
  revalidatePath("/admin/queues/import");
  redirect("/admin/queues/import");
}

export async function archiveImportedAction(
  formData: FormData,
): Promise<void> {
  await requireAdmin();

  const parsed = z.uuid().safeParse(formData.get("id"));
  if (!parsed.success) redirect("/admin/queues/import");

  const slug = await archiveImportedListing(parsed.data);
  if (slug) await revalidateListings({ slug });

  revalidatePath("/admin/queues/import");
  redirect("/admin/queues/import");
}
