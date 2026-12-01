"use client";

import { useActionState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArchiveIcon,
  CopyIcon,
  EyeIcon,
  UploadIcon,
  Undo2Icon,
} from "lucide-react";

import {
  archiveListingAction,
  duplicateListingAction,
  publishListingAction,
  unpublishListingAction,
} from "@/app/admin/actions/listings";
import { StatusBadge } from "@/components/admin/status-badge";
import { SubmitButton } from "@/components/admin/submit-button";
import { Button } from "@/components/ui/button";
import { ADMIN_FORM_IDLE } from "@/lib/admin/action-types";
import type { AdminMessages } from "@/lib/admin/messages";
import type { AdminListing } from "@/lib/admin/types";

export function PublishPanel({
  listing,
  t,
}: {
  listing: AdminListing;
  t: AdminMessages;
}) {
  const router = useRouter();
  const [publishState, publishAction] = useActionState(
    publishListingAction,
    ADMIN_FORM_IDLE,
  );
  const [unpublishState, unpublishAction] = useActionState(
    unpublishListingAction,
    ADMIN_FORM_IDLE,
  );
  const [archiveState, archiveAction] = useActionState(
    archiveListingAction,
    ADMIN_FORM_IDLE,
  );
  const [duplicateState, duplicateAction] = useActionState(
    duplicateListingAction,
    ADMIN_FORM_IDLE,
  );

  const states = [publishState, unpublishState, archiveState, duplicateState];

  useEffect(() => {
    const statuses = [
      publishState.status,
      unpublishState.status,
      archiveState.status,
      duplicateState.status,
    ];

    if (statuses.includes("success")) {
      router.refresh();
    }
  }, [
    publishState.status,
    unpublishState.status,
    archiveState.status,
    duplicateState.status,
    router,
  ]);

  const errors = states
    .filter((state) => state.status === "error")
    .map((state) => state.message)
    .filter((message): message is string => Boolean(message));
  const problems = publishState.problems ?? [];
  const success = states.find((state) => state.status === "success")?.message;

  const hint =
    listing.status === "published"
      ? t.publish.publishedHint
      : listing.status === "archived"
        ? t.publish.archivedHint
        : t.publish.draftHint;

  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-6">
      <h2 className="font-display text-lg font-semibold text-ink">
        {t.publish.title}
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        {t.publish.description}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">
          {t.publish.currentStatus}:
        </span>
        <StatusBadge
          status={listing.status}
          label={t.listings.status[listing.status]}
        />
        <span className="text-xs text-muted-foreground">
          {t.editor.fields.version} {listing.version}
        </span>
      </div>

      <p className="mt-2 text-sm text-muted-foreground">{hint}</p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {listing.status !== "published" ? (
          <form action={publishAction}>
            <input type="hidden" name="id" value={listing.id} />
            <input type="hidden" name="version" value={listing.version} />
            <SubmitButton pendingLabel={t.publish.publishing}>
              <UploadIcon aria-hidden="true" />
              {t.publish.publish}
            </SubmitButton>
          </form>
        ) : (
          <form
            action={unpublishAction}
            onSubmit={(event) => {
              if (!window.confirm(t.publish.confirmUnpublish)) {
                event.preventDefault();
              }
            }}
          >
            <input type="hidden" name="id" value={listing.id} />
            <input type="hidden" name="version" value={listing.version} />
            <SubmitButton
              variant="outline"
              pendingLabel={t.publish.unpublishing}
            >
              <Undo2Icon aria-hidden="true" />
              {t.publish.unpublish}
            </SubmitButton>
          </form>
        )}

        {listing.status !== "archived" ? (
          <form
            action={archiveAction}
            onSubmit={(event) => {
              if (!window.confirm(t.publish.confirmArchive)) {
                event.preventDefault();
              }
            }}
          >
            <input type="hidden" name="id" value={listing.id} />
            <input type="hidden" name="version" value={listing.version} />
            <SubmitButton variant="outline" pendingLabel={t.publish.archiving}>
              <ArchiveIcon aria-hidden="true" />
              {t.publish.archive}
            </SubmitButton>
          </form>
        ) : null}

        <form action={duplicateAction}>
          <input type="hidden" name="id" value={listing.id} />
          <SubmitButton variant="ghost" pendingLabel={t.common.creating}>
            <CopyIcon aria-hidden="true" />
            {t.common.duplicate}
          </SubmitButton>
        </form>

        <Button asChild variant="outline">
          <Link href={`/admin/listings/${listing.id}/preview`}>
            <EyeIcon aria-hidden="true" />
            {t.common.preview}
          </Link>
        </Button>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        {t.publish.publishHint}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        {t.publish.archiveHint}
      </p>

      {errors.length > 0 || problems.length > 0 ? (
        <div
          role="alert"
          className="mt-3 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          {errors.map((message) => (
            <p key={message}>{message}</p>
          ))}
          {problems.length > 0 ? (
            <ul className="mt-1 list-disc pl-5">
              {problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {success ? (
        <p role="status" className="mt-3 text-sm font-medium text-success">
          {success}
        </p>
      ) : null}
    </section>
  );
}
