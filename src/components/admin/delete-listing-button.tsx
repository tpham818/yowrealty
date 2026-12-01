"use client";

import { useActionState } from "react";
import { Trash2Icon } from "lucide-react";

import { deleteListingAction } from "@/app/admin/actions/listings";
import { SubmitButton } from "@/components/admin/submit-button";
import { ADMIN_FORM_IDLE } from "@/lib/admin/action-types";
import type { AdminMessages } from "@/lib/admin/messages";
import type { AdminListingStatus } from "@/lib/admin/types";
import { cn } from "@/lib/utils";

/**
 * Destructive action on the editor header. It lives outside the listing form
 * because forms cannot be nested, and deletes any status, drafts included.
 *
 * `compact` is the icon-only version used by the listings table; `returnTo`
 * brings the user back to the same filtered list after deleting.
 */
export function DeleteListingButton({
  listingId,
  status,
  t,
  returnTo,
  compact = false,
}: {
  listingId: string;
  status: AdminListingStatus;
  t: AdminMessages;
  returnTo?: string;
  compact?: boolean;
}) {
  const [state, formAction] = useActionState(
    deleteListingAction,
    ADMIN_FORM_IDLE,
  );

  return (
    <form
      action={formAction}
      className="inline-flex"
      onSubmit={(event) => {
        const message =
          status === "published"
            ? t.editor.deleteConfirmPublished
            : t.editor.deleteConfirm;

        if (!window.confirm(message)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={listingId} />
      {returnTo ? (
        <input type="hidden" name="returnTo" value={returnTo} />
      ) : null}
      <SubmitButton
        variant={compact ? "ghost" : "outline"}
        size={compact ? "icon-sm" : "sm"}
        pendingLabel={compact ? undefined : t.editor.deleting}
        aria-label={compact ? t.editor.deleteListing : undefined}
        title={compact ? t.editor.deleteListing : undefined}
        className={cn(
          "text-destructive hover:bg-destructive/10 hover:text-destructive",
          !compact && "border-destructive/40",
        )}
      >
        <Trash2Icon aria-hidden="true" />
        {compact ? null : t.editor.deleteListing}
      </SubmitButton>
      {state.status === "error" && state.message ? (
        <span
          role="alert"
          className="ml-2 self-center text-xs text-destructive"
        >
          {state.message}
        </span>
      ) : null}
    </form>
  );
}
