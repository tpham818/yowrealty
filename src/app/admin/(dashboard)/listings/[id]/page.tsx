import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";

import { AuditList } from "@/components/admin/audit-list";
import { FloorPlanEditor } from "@/components/admin/floor-plan-editor";
import { ListingForm } from "@/components/admin/listing-form";
import {
  PhotoManager,
  type PhotoManagerImage,
} from "@/components/admin/photo-manager";
import { PublishPanel } from "@/components/admin/publish-panel";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { getAdminDictionary } from "@/lib/admin/locale";
import { getAdminRepository } from "@/lib/admin/repository";
import type { AdminImage } from "@/lib/admin/types";
import { resolveMediaUrl } from "@/lib/media/url";
import { isMediaStorageConfigured } from "@/lib/media/r2";

export const instant = false;

function imageUrl(image: AdminImage, slug: string): PhotoManagerImage {
  try {
    return {
      ...image,
      url: resolveMediaUrl(
        { storageKey: image.storageKey, externalUrl: image.externalUrl },
        slug,
      ),
    };
  } catch {
    return { ...image, url: "" };
  }
}

export default async function AdminListingEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { locale, t } = await getAdminDictionary();
  const repository = getAdminRepository();
  const listing = await repository.getById(id);

  if (!listing) {
    notFound();
  }

  const [audit, mediaJobs] = await Promise.all([
    repository.auditForListing(listing.id, 20),
    repository.unfinishedMediaJobs(listing.id),
  ]);
  const images = listing.images.map((image) => imageUrl(image, listing.slug));
  const today = new Date().toISOString().slice(0, 10);
  const title =
    (locale === "vi"
      ? listing.titleVi || listing.titleEn
      : listing.titleEn || listing.titleVi) || t.editor.untitled;

  return (
    <div className="space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/admin/listings">
            <ArrowLeftIcon aria-hidden="true" />
            {t.editor.backToListings}
          </Link>
        </Button>

        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-semibold text-ink">
            {title}
          </h1>
          <StatusBadge
            status={listing.status}
            label={t.listings.status[listing.status]}
          />
          {listing.featured ? (
            <span className="text-xs font-semibold text-highlight">
              {t.listings.featured}
            </span>
          ) : null}
        </div>

        <p className="mt-1 font-mono text-xs text-muted-foreground">
          {listing.slug} · {t.editor.fields.version} {listing.version}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0 space-y-6">
          <ListingForm
            mode="edit"
            listing={listing}
            locale={locale}
            t={t}
            today={today}
          />

          {listing.listingType === "building" ? (
            <FloorPlanEditor
              listingId={listing.id}
              version={listing.version}
              plans={listing.floorPlans}
              t={t}
            />
          ) : null}

          <PhotoManager
            key={`${listing.id}:${images
              .map(
                (image) =>
                  `${image.id}-${image.sortOrder}-${image.isCover}-${image.altVi}-${image.altEn}`,
              )
              .join("|")}`}
            listingId={listing.id}
            images={images}
            jobs={mediaJobs}
            t={t}
            uploadEnabled={isMediaStorageConfigured()}
          />
        </div>

        <aside className="space-y-6 lg:sticky lg:top-6">
          <PublishPanel listing={listing} t={t} />

          <section className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-6">
            <h2 className="font-display text-lg font-semibold text-ink">
              {t.audit.title}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {t.audit.description}
            </p>
            <div className="mt-3">
              <AuditList entries={audit} locale={locale} t={t} compact />
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
