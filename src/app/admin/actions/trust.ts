"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { adminGuard, isAdminGuardFailure } from "@/lib/admin/server-helpers";
import { getDb } from "@/lib/db/client";
import { revalidateListings } from "@/lib/listings/revalidate";
import { createTrustRepository } from "@/lib/trust/repository";

async function requireAdmin(): Promise<void> {
  const guard = await adminGuard();
  if (isAdminGuardFailure(guard)) redirect("/admin/login");
}

function listingId(formData: FormData): string | null {
  const parsed = z.uuid().safeParse(formData.get("id"));
  return parsed.success ? parsed.data : null;
}

async function revalidateListingById(id: string): Promise<string | null> {
  const snapshot = await createTrustRepository(getDb()).getListingTrust(id);
  if (snapshot) await revalidateListings({ slug: snapshot.slug });
  return snapshot?.slug ?? null;
}

export async function verifyRealAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = listingId(formData);
  if (!id) redirect("/admin/queues/fake");

  await createTrustRepository(getDb()).verifyReal(id);
  await revalidateListingById(id);
  revalidatePath("/admin/queues/fake");
  revalidatePath(`/admin/listings/${id}`);
  redirect("/admin/queues/fake");
}

export async function confirmFakeAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = listingId(formData);
  if (!id) redirect("/admin/queues/fake");

  await createTrustRepository(getDb()).confirmFake(id);
  await revalidateListingById(id);
  revalidatePath("/admin/queues/fake");
  revalidatePath(`/admin/listings/${id}`);
  redirect("/admin/queues/fake");
}

export async function clearReviewAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = listingId(formData);
  if (!id) redirect("/admin/queues/fake");

  await createTrustRepository(getDb()).clearReview(id);
  await revalidateListingById(id);
  revalidatePath("/admin/queues/fake");
  revalidatePath("/admin/queues/availability");
  revalidatePath(`/admin/listings/${id}`);
  redirect("/admin/queues/fake");
}

export async function confirmUnavailableAction(
  formData: FormData,
): Promise<void> {
  await requireAdmin();
  const id = listingId(formData);
  if (!id) redirect("/admin/queues/availability");

  await createTrustRepository(getDb()).confirmUnavailable(id);
  await revalidateListingById(id);
  revalidatePath("/admin/queues/availability");
  revalidatePath("/admin/suppressions");
  redirect("/admin/queues/availability");
}

export async function confirmAvailableAction(
  formData: FormData,
): Promise<void> {
  await requireAdmin();
  const id = listingId(formData);
  if (!id) redirect("/admin/queues/availability");

  const override = Number(formData.get("overrideDays") ?? "");
  await createTrustRepository(getDb()).confirmAvailable(id, {
    overrideDays:
      Number.isFinite(override) && override > 0 ? override : undefined,
  });
  await revalidateListingById(id);
  revalidatePath("/admin/queues/availability");
  redirect("/admin/queues/availability");
}

export async function setExpectedDaysAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = listingId(formData);
  if (!id) redirect("/admin/queues/availability");

  const raw = String(formData.get("expectedDays") ?? "").trim();
  const days = raw === "" ? null : Number(raw);

  await createTrustRepository(getDb()).setExpectedDays(
    id,
    days !== null && Number.isFinite(days) && days > 0 ? days : null,
  );
  await revalidateListingById(id);
  revalidatePath("/admin/queues/availability");
  redirect("/admin/queues/availability");
}

export async function clearSuppressionAction(
  formData: FormData,
): Promise<void> {
  await requireAdmin();
  const id = listingId(formData);
  if (!id) redirect("/admin/suppressions");

  await createTrustRepository(getDb()).clearSuppression(id);
  await revalidateListingById(id);
  revalidatePath("/admin/suppressions");
  redirect("/admin/suppressions");
}

export async function extendSuppressionAction(
  formData: FormData,
): Promise<void> {
  await requireAdmin();
  const id = listingId(formData);
  if (!id) redirect("/admin/suppressions");

  const days = Number(formData.get("days") ?? 30);
  await createTrustRepository(getDb()).extendSuppression(
    id,
    Number.isFinite(days) && days > 0 ? days : 30,
  );
  await revalidateListingById(id);
  revalidatePath("/admin/suppressions");
  redirect("/admin/suppressions");
}

export async function invalidateReportAction(
  formData: FormData,
): Promise<void> {
  await requireAdmin();
  const parsed = z.uuid().safeParse(formData.get("id"));
  if (!parsed.success) redirect("/admin/reports");

  await createTrustRepository(getDb()).invalidateReport(parsed.data);
  await revalidateListings();
  revalidatePath("/admin/reports");
  revalidatePath("/admin/queues/fake");
  redirect("/admin/reports");
}

export async function markPosterAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const parsed = z.uuid().safeParse(formData.get("id"));
  if (!parsed.success) redirect("/admin/posters");

  const fake = formData.get("fake") === "true";
  await createTrustRepository(getDb()).setPosterFake(parsed.data, fake);
  await revalidateListings();
  revalidatePath("/admin/posters");
  revalidatePath("/admin/queues/fake");
  redirect("/admin/posters");
}

export async function mergeCandidateAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const parsed = z.uuid().safeParse(formData.get("id"));
  const survivor = z.uuid().safeParse(formData.get("survivorId") ?? "");
  if (!parsed.success) redirect("/admin/queues/duplicates");

  await createTrustRepository(getDb()).mergeDuplicate(
    parsed.data,
    survivor.success ? survivor.data : undefined,
  );
  await revalidateListings();
  revalidatePath("/admin/queues/duplicates");
  redirect("/admin/queues/duplicates");
}

export async function rejectCandidateAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const parsed = z.uuid().safeParse(formData.get("id"));
  if (!parsed.success) redirect("/admin/queues/duplicates");

  await createTrustRepository(getDb()).rejectDuplicate(parsed.data);
  revalidatePath("/admin/queues/duplicates");
  redirect("/admin/queues/duplicates");
}
