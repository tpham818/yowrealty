"use client";

import { useActionState } from "react";
import { CopyIcon } from "lucide-react";

import { duplicateListingAction } from "@/app/admin/actions/listings";
import { SubmitButton } from "@/components/admin/submit-button";
import { ADMIN_FORM_IDLE } from "@/lib/admin/action-types";
import type { AdminMessages } from "@/lib/admin/messages";

/**
 * Duplicating creates a new draft and navigates to it; it is deliberately
 * outside the page's Save action because it does not edit the source listing.
 */
export function DuplicateListingButton({
  listingId,
  t,
}: {
  listingId: string;
  t: AdminMessages;
}) {
  const [state, formAction] = useActionState(
    duplicateListingAction,
    ADMIN_FORM_IDLE,
  );

  return (
    <form action={formAction} className="inline-flex">
      <input type="hidden" name="id" value={listingId} />
      <SubmitButton
        variant="outline"
        size="sm"
        pendingLabel={t.common.creating}
      >
        <CopyIcon aria-hidden="true" />
        {t.common.duplicate}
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
