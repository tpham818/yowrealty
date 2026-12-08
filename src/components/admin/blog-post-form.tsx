"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { saveBlogAction } from "@/app/admin/actions/blog";
import { BlogCoverUpload } from "@/components/admin/blog-cover-upload";
import { MarkdownEditor } from "@/components/admin/markdown-editor";
import { StatusBadge } from "@/components/admin/status-badge";
import { SubmitButton } from "@/components/admin/submit-button";
import { RemoteImage } from "@/components/media/remote-image";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { ADMIN_FORM_IDLE } from "@/lib/admin/action-types";
import type { AdminBlogPost } from "@/lib/admin/blog-types";
import type { AdminMessages } from "@/lib/admin/messages";
import { BLOG_CATEGORIES } from "@/lib/data/blog-categories";
import { resolveImageSource } from "@/lib/media/url";
import { cn } from "@/lib/utils";

export interface BlogPostFormProps {
  mode: "create" | "edit";
  post: AdminBlogPost;
  t: AdminMessages;
  uploadEnabled: boolean;
}

function Field({
  id,
  label,
  error,
  hint,
  children,
  className,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const inputClassName = "min-h-9";

export function BlogPostForm({
  mode,
  post,
  t,
  uploadEnabled,
}: BlogPostFormProps) {
  const router = useRouter();
  const [state, formAction] = useActionState(saveBlogAction, ADMIN_FORM_IDLE);
  const [slug, setSlug] = useState(post.slug);
  const [category, setCategory] = useState(post.category);
  const [titleVi, setTitleVi] = useState(post.titleVi);
  const [titleEn, setTitleEn] = useState(post.titleEn);
  const [excerptVi, setExcerptVi] = useState(post.excerptVi);
  const [excerptEn, setExcerptEn] = useState(post.excerptEn);
  const [bodyVi, setBodyVi] = useState(post.bodyVi);
  const [bodyEn, setBodyEn] = useState(post.bodyEn);
  const [coverImageUrl, setCoverImageUrl] = useState(post.coverImageUrl);
  const [coverAltVi, setCoverAltVi] = useState(post.coverAltVi);
  const [coverAltEn, setCoverAltEn] = useState(post.coverAltEn);
  const initialPublishedAt = post.publishedAt ?? "";
  const [publishedAt, setPublishedAt] = useState(initialPublishedAt);
  const [lastPublishedAt, setLastPublishedAt] = useState(post.publishedAt);
  const version = state.version ?? post.version;
  const error = (field: string) => state.fieldErrors[field];
  const coverPreview = resolveImageSource(coverImageUrl, "blog cover");
  const hasCover = coverPreview.length > 0;

  // The server stamps `publishedAt` on first publish. Sync the date input when
  // the refreshed row arrives without an effect-driven state cascade.
  if (post.publishedAt !== lastPublishedAt) {
    setLastPublishedAt(post.publishedAt);
    setPublishedAt(initialPublishedAt);
  }

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
    }
  }, [state.status, state.version, router]);

  const statusHint =
    post.status === "published"
      ? t.blog.editor.publishedHint
      : post.status === "archived"
        ? t.blog.editor.archivedHint
        : t.blog.editor.draftHint;

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="version" value={version} />
      <input type="hidden" name="coverImageUrl" value={coverImageUrl} />
      {mode === "edit" ? (
        <input type="hidden" name="id" value={post.id} />
      ) : null}

      {state.status === "error" ? (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive"
        >
          <p className="font-medium">{state.message}</p>
          {state.problems?.length ? (
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {state.problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {state.status === "success" && state.message ? (
        <p
          role="status"
          className="rounded-xl border border-success/30 bg-success/10 p-4 text-sm font-medium text-ink"
        >
          {state.message}
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem] xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 space-y-6">
          <section className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-6">
            <h2 className="font-display text-lg font-semibold text-ink">
              {t.blog.editor.sections.content}
            </h2>

            <div className="mt-4 space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <Field
                  id="titleVi"
                  label={t.blog.editor.fields.titleVi}
                  error={error("titleVi")}
                >
                  <Input
                    id="titleVi"
                    name="titleVi"
                    value={titleVi}
                    onChange={(event) => setTitleVi(event.target.value)}
                    className={inputClassName}
                  />
                </Field>
                <Field
                  id="titleEn"
                  label={t.blog.editor.fields.titleEn}
                  error={error("titleEn")}
                >
                  <Input
                    id="titleEn"
                    name="titleEn"
                    value={titleEn}
                    onChange={(event) => setTitleEn(event.target.value)}
                    className={inputClassName}
                  />
                </Field>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <Field
                  id="slug"
                  label={t.blog.editor.fields.slug}
                  hint={t.blog.editor.help.slugHint}
                  error={error("slug")}
                >
                  <Input
                    id="slug"
                    name="slug"
                    value={slug}
                    onChange={(event) => setSlug(event.target.value)}
                    className={inputClassName}
                    placeholder="my-post-slug"
                  />
                </Field>

                <Field
                  id="category"
                  label={t.blog.editor.fields.category}
                  error={error("category")}
                >
                  <NativeSelect
                    id="category"
                    name="category"
                    value={category}
                    onChange={(event) =>
                      setCategory(event.target.value as typeof category)
                    }
                    className={inputClassName}
                  >
                    {BLOG_CATEGORIES.map((item) => (
                      <option key={item} value={item}>
                        {t.blog.categories[item]}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <Field
                  id="excerptVi"
                  label={t.blog.editor.fields.excerptVi}
                  error={error("excerptVi")}
                >
                  <Textarea
                    id="excerptVi"
                    name="excerptVi"
                    value={excerptVi}
                    onChange={(event) => setExcerptVi(event.target.value)}
                    className="min-h-20"
                  />
                </Field>
                <Field
                  id="excerptEn"
                  label={t.blog.editor.fields.excerptEn}
                  error={error("excerptEn")}
                >
                  <Textarea
                    id="excerptEn"
                    name="excerptEn"
                    value={excerptEn}
                    onChange={(event) => setExcerptEn(event.target.value)}
                    className="min-h-20"
                  />
                </Field>
              </div>

              <MarkdownEditor
                id="bodyVi"
                name="bodyVi"
                label={t.blog.editor.fields.bodyVi}
                value={bodyVi}
                onChange={setBodyVi}
                t={t}
                hint={t.blog.editor.help.markdownHint}
                error={error("bodyVi")}
              />

              <MarkdownEditor
                id="bodyEn"
                name="bodyEn"
                label={t.blog.editor.fields.bodyEn}
                value={bodyEn}
                onChange={setBodyEn}
                t={t}
                hint={t.blog.editor.help.markdownHint}
                error={error("bodyEn")}
              />
            </div>
          </section>

          <section className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-6">
            <h2 className="font-display text-lg font-semibold text-ink">
              {t.blog.editor.sections.cover}
            </h2>

            <div className="mt-4 space-y-4">
              <BlogCoverUpload
                t={t}
                uploadEnabled={uploadEnabled}
                hasCover={hasCover}
                onUploaded={(key) => setCoverImageUrl(key)}
                onRemove={() => setCoverImageUrl("")}
              />

              {error("coverImageUrl") ? (
                <p role="alert" className="text-xs text-destructive">
                  {error("coverImageUrl")}
                </p>
              ) : null}

              <div className="overflow-hidden rounded-xl border border-border bg-muted">
                {hasCover ? (
                  <div className="relative h-48 w-full sm:h-56 lg:h-64">
                    <RemoteImage
                      src={coverPreview}
                      alt={coverAltEn || coverAltVi || ""}
                      fill
                      sizes="(min-width: 1024px) 640px, 100vw"
                    />
                  </div>
                ) : (
                  <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                    {t.blog.editor.noCover}
                  </p>
                )}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <Field
                  id="coverAltVi"
                  label={t.blog.editor.fields.coverAltVi}
                  error={error("coverAltVi")}
                >
                  <Input
                    id="coverAltVi"
                    name="coverAltVi"
                    value={coverAltVi}
                    onChange={(event) => setCoverAltVi(event.target.value)}
                    className={inputClassName}
                  />
                </Field>
                <Field
                  id="coverAltEn"
                  label={t.blog.editor.fields.coverAltEn}
                  error={error("coverAltEn")}
                >
                  <Input
                    id="coverAltEn"
                    name="coverAltEn"
                    value={coverAltEn}
                    onChange={(event) => setCoverAltEn(event.target.value)}
                    className={inputClassName}
                  />
                </Field>
              </div>
            </div>
          </section>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start">
          <section className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-5">
            <h2 className="font-display text-lg font-semibold text-ink">
              {t.blog.editor.sections.publishing}
            </h2>

            <div className="mt-3 space-y-2">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {t.blog.editor.currentStatus}
              </p>
              <StatusBadge
                status={post.status}
                label={t.blog.status[post.status]}
              />
              <p className="text-xs text-muted-foreground">{statusHint}</p>
            </div>

            <div className="mt-4">
              <Field
                id="publishedAt"
                label={t.blog.editor.fields.publishedAt}
                hint={t.blog.editor.help.publishedAtHint}
                error={error("publishedAt")}
              >
                <Input
                  id="publishedAt"
                  name="publishedAt"
                  type="date"
                  value={publishedAt}
                  onChange={(event) => setPublishedAt(event.target.value)}
                  className={inputClassName}
                />
              </Field>
            </div>

            <div className="mt-5 space-y-2">
              <SubmitButton
                name="intent"
                value="save"
                variant="outline"
                className="w-full"
                pendingLabel={t.common.saving}
              >
                {mode === "create"
                  ? t.blog.editor.createDraft
                  : t.blog.editor.saveChanges}
              </SubmitButton>

              {post.status !== "published" ? (
                <SubmitButton
                  name="intent"
                  value="publish"
                  className="w-full"
                  pendingLabel={t.blog.editor.publishing}
                >
                  {t.blog.editor.publish}
                </SubmitButton>
              ) : (
                <>
                  <SubmitButton
                    name="intent"
                    value="unpublish"
                    variant="outline"
                    className="w-full"
                    pendingLabel={t.blog.editor.unpublishing}
                  >
                    {t.blog.editor.unpublish}
                  </SubmitButton>
                  <SubmitButton
                    name="intent"
                    value="archive"
                    variant="outline"
                    className="w-full"
                    pendingLabel={t.blog.editor.archiving}
                  >
                    {t.blog.editor.archive}
                  </SubmitButton>
                </>
              )}
            </div>

            {mode === "create" ? (
              <p className="mt-3 text-xs text-muted-foreground">
                {t.blog.editor.createHint}
              </p>
            ) : null}
          </section>
        </aside>
      </div>
    </form>
  );
}
