"use client";

import { useActionState } from "react";
import { Trash2Icon } from "lucide-react";

import { deleteBlogAction } from "@/app/admin/actions/blog";
import { SubmitButton } from "@/components/admin/submit-button";
import { ADMIN_FORM_IDLE } from "@/lib/admin/action-types";
import type { AdminBlogStatus } from "@/lib/admin/blog-types";
import type { AdminMessages } from "@/lib/admin/messages";
import { cn } from "@/lib/utils";

/**
 * Destructive blog action. It lives outside the editor form because forms
 * cannot be nested, and it deletes drafts as well as published posts.
 */
export function DeleteBlogPostButton({
  postId,
  status,
  t,
  compact = false,
}: {
  postId: string;
  status: AdminBlogStatus;
  t: AdminMessages;
  compact?: boolean;
}) {
  const [state, formAction] = useActionState(deleteBlogAction, ADMIN_FORM_IDLE);

  return (
    <form
      action={formAction}
      className="inline-flex"
      onSubmit={(event) => {
        const message =
          status === "published"
            ? t.blog.editor.deleteConfirmPublished
            : t.blog.editor.deleteConfirm;

        if (!window.confirm(message)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={postId} />
      <SubmitButton
        variant={compact ? "ghost" : "outline"}
        size={compact ? "icon-sm" : "sm"}
        pendingLabel={compact ? undefined : t.blog.editor.deleting}
        aria-label={compact ? t.blog.editor.deletePost : undefined}
        title={compact ? t.blog.editor.deletePost : undefined}
        className={cn(
          "text-destructive hover:bg-destructive/10 hover:text-destructive",
          !compact && "border-destructive/40",
        )}
      >
        <Trash2Icon aria-hidden="true" />
        {compact ? null : t.blog.editor.deletePost}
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
