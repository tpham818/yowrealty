"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import type { AdminFormState } from "@/lib/admin/action-types";
import { getAdminBlogRepository } from "@/lib/admin/blog-repository";
import type { AdminBlogPost, AdminBlogStatus } from "@/lib/admin/blog-types";
import {
  blogInputSchema,
  getBlogPublishProblems,
  parseBlogFormData,
  type BlogPublishProblem,
} from "@/lib/admin/blog-validation";
import type { AdminMessages } from "@/lib/admin/messages";
import {
  adminGuard,
  fieldErrorMessages,
  genericFailure,
  isAdminGuardFailure,
  toFormFailure,
  validationMessage,
} from "@/lib/admin/server-helpers";
import { fieldIssues, slugify, uniqueSlug } from "@/lib/admin/validation";
import { revalidateBlog } from "@/lib/blog/revalidate";
import { deleteBlogCoverObjects } from "@/lib/media/storage";

const intentSchema = z.enum(["save", "publish", "unpublish", "archive"]);
type BlogIntent = z.infer<typeof intentSchema>;

function text(formData: FormData, name: string): string {
  const value = formData.get(name);

  return typeof value === "string" ? value : "";
}

function problemMessages(
  t: AdminMessages,
  problems: readonly BlogPublishProblem[],
): string[] {
  return problems.map((problem) => {
    switch (problem) {
      case "slug":
        return t.blog.editor.problems.slug;
      case "title":
        return t.blog.editor.problems.title;
      case "excerpt":
        return t.blog.editor.problems.excerpt;
      case "body":
        return t.blog.editor.problems.body;
      case "cover":
        return t.blog.editor.problems.cover;
      case "coverAlt":
        return t.blog.editor.problems.coverAlt;
    }
  });
}

function savedMessage(intent: BlogIntent, t: AdminMessages): string {
  switch (intent) {
    case "publish":
      return t.blog.editor.publishedMessage;
    case "unpublish":
      return t.blog.editor.unpublishedMessage;
    case "archive":
      return t.blog.editor.archivedMessage;
    case "save":
      return t.blog.editor.saved;
  }
}

function targetStatus(intent: BlogIntent): AdminBlogStatus | null {
  switch (intent) {
    case "publish":
      return "published";
    case "unpublish":
      return "draft";
    case "archive":
      return "archived";
    case "save":
      return null;
  }
}

export async function saveBlogAction(
  _previousState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const guard = await adminGuard();

  if (isAdminGuardFailure(guard)) {
    return toFormFailure(guard);
  }

  const intentParsed = intentSchema.safeParse(text(formData, "intent"));
  const intent: BlogIntent = intentParsed.success ? intentParsed.data : "save";
  const parsed = blogInputSchema.safeParse(parseBlogFormData(formData));

  if (!parsed.success) {
    return {
      status: "error",
      message: guard.t.common.error,
      fieldErrors: fieldErrorMessages(guard.t, fieldIssues(parsed.error)),
    };
  }

  const input = parsed.data;
  const repository = getAdminBlogRepository();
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

  const requested =
    input.slug ||
    before?.slug ||
    slugify(input.titleVi || input.titleEn || "blog-post");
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

  // Publishing requires complete bilingual content, and so does saving an
  // already-public post: otherwise an edit could silently remove a required
  // field from the live page.
  const requiresPublishContent =
    intent === "publish" ||
    (intent === "save" && before?.status === "published");

  if (requiresPublishContent) {
    const problems = getBlogPublishProblems(input, slug);

    if (problems.length > 0) {
      return {
        status: "error",
        message: guard.t.blog.editor.problems.generic,
        fieldErrors: {},
        problems: problemMessages(guard.t, problems),
      };
    }
  }

  let current: AdminBlogPost;

  if (!before) {
    let created: AdminBlogPost;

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

      console.error("[admin] create blog post failed", error);

      return toFormFailure(genericFailure(guard.t));
    }

    current = created;

    if (intent === "publish") {
      const published = await repository.updateStatus(
        created.id,
        created.version,
        "published",
      );

      if (published.status !== "ok") {
        return {
          status: "error",
          message:
            published.status === "conflict"
              ? guard.t.blog.editor.conflict
              : guard.t.common.notFound,
          fieldErrors: {},
        };
      }

      current = published.post;
    }
  } else {
    let updated: Awaited<ReturnType<typeof repository.update>>;

    try {
      updated = await repository.update(before.id, input.version, input, slug);
    } catch (error) {
      if (error instanceof Error && /unique|duplicate/i.test(error.message)) {
        return {
          status: "error",
          message: guard.t.common.error,
          fieldErrors: { slug: validationMessage(guard.t, "duplicateSlug") },
        };
      }

      console.error("[admin] update blog post failed", error);

      return toFormFailure(genericFailure(guard.t));
    }

    if (updated.status === "conflict") {
      return {
        status: "error",
        message: guard.t.blog.editor.conflict,
        fieldErrors: {},
      };
    }

    if (updated.status === "notFound") {
      return {
        status: "error",
        message: guard.t.common.notFound,
        fieldErrors: {},
      };
    }

    current = updated.post;

    const target = targetStatus(intent);

    if (target && current.status !== target) {
      const transition = await repository.updateStatus(
        current.id,
        current.version,
        target,
      );

      if (transition.status === "conflict") {
        return {
          status: "error",
          message: guard.t.blog.editor.conflict,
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

      current = transition.post;
    }
  }

  // Replacing a cover should not leave the old derivatives in the public
  // bucket. This is best effort: the post save already succeeded.
  if (before?.coverImageUrl && before.coverImageUrl !== current.coverImageUrl) {
    try {
      await deleteBlogCoverObjects(before.coverImageUrl);
    } catch (error) {
      console.error("[admin] old blog cover cleanup failed", error);
    }
  }

  await revalidateBlog({ slug: current.slug });

  if (before && before.slug !== current.slug) {
    await revalidateBlog({ slug: before.slug });
  }

  if (!before) {
    redirect(`/admin/blog/${current.id}`);
  }

  return {
    status: "success",
    message: savedMessage(intent, guard.t),
    fieldErrors: {},
    version: current.version,
  };
}

export async function deleteBlogAction(
  _previousState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const guard = await adminGuard();

  if (isAdminGuardFailure(guard)) {
    return toFormFailure(guard);
  }

  const id = text(formData, "id");
  const repository = getAdminBlogRepository();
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

  let removed: boolean;

  try {
    removed = await repository.remove(before.id);
  } catch (error) {
    console.error("[admin] delete blog post failed", error);

    return toFormFailure(genericFailure(guard.t));
  }

  if (!removed) {
    return {
      status: "error",
      message: guard.t.common.notFound,
      fieldErrors: {},
    };
  }

  try {
    await deleteBlogCoverObjects(before.coverImageUrl);
  } catch (error) {
    console.error("[admin] deleted blog cover cleanup failed", error);
  }

  await revalidateBlog({ slug: before.slug });
  redirect("/admin/blog");
}
