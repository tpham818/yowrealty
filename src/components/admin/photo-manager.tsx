"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import {
  GripVerticalIcon,
  ImageUpIcon,
  StarIcon,
  Trash2Icon,
} from "lucide-react";

import { requestUploadAction } from "@/app/admin/actions/media";
import { usePhotoUploads } from "@/components/admin/photo-upload-context";
import { SubmitButton } from "@/components/admin/submit-button";
import { RemoteImage } from "@/components/media/remote-image";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AdminMessages } from "@/lib/admin/messages";
import type { AdminImage, AdminMediaJob } from "@/lib/admin/types";
import { cn } from "@/lib/utils";

export interface PhotoManagerImage extends AdminImage {
  url: string;
}

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 15 * 1024 * 1024;

interface EditorImage extends AdminImage {
  deleted: boolean;
}

function jobStatusLabel(job: AdminMediaJob, t: AdminMessages): string {
  switch (job.status) {
    case "queued":
      return t.photos.jobQueued;
    case "processing":
      return t.photos.jobProcessing;
    case "ready":
      return t.photos.jobReady;
    case "failed":
      return t.photos.jobFailed;
  }
}

/**
 * Photo editor for the one-Save listing form.
 *
 * Cover choice, order, alt text and deletions are local state until the page's
 * Save action submits the hidden `images` payload. Uploaded files are processed
 * immediately into the private/public storage, but their rows stay `pending`
 * and are invisible publicly until Save commits them.
 */
export function PhotoManager({
  mode,
  listingId,
  unitId = null,
  images: initialImages,
  jobs,
  t,
  uploadEnabled,
}: {
  mode: "create" | "edit";
  listingId: string;
  /** Set to manage one unit's photos instead of the listing's own gallery. */
  unitId?: string | null;
  images: AdminImage[];
  jobs: AdminMediaJob[];
  t: AdminMessages;
  uploadEnabled: boolean;
}) {
  const [images, setImages] = useState<EditorImage[]>(() =>
    initialImages.map((image) => ({ ...image, deleted: false })),
  );
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [failedJobId, setFailedJobId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploads = usePhotoUploads();
  const visible = images.filter((image) => !image.deleted);

  function updateImage(id: string, patch: Partial<EditorImage>) {
    setImages((current) =>
      current.map((image) =>
        image.id === id ? { ...image, ...patch } : image,
      ),
    );
  }

  function makeCover(id: string) {
    uploads?.markDirty();
    setImages((current) =>
      current.map((image) => ({
        ...image,
        isCover: image.id === id,
      })),
    );
  }

  function move(id: string, direction: -1 | 1) {
    uploads?.markDirty();
    setImages((current) => {
      const active = current.filter((image) => !image.deleted);
      const index = active.findIndex((image) => image.id === id);
      const target = index + direction;

      if (index < 0 || target < 0 || target >= active.length) {
        return current;
      }

      const nextActive = [...active];
      const [item] = nextActive.splice(index, 1);

      if (!item) {
        return current;
      }

      nextActive.splice(target, 0, item);

      return [...nextActive, ...current.filter((image) => image.deleted)];
    });
  }

  function reorder(dragged: string, target: string) {
    if (dragged === target) {
      return;
    }

    uploads?.markDirty();
    setImages((current) => {
      const active = current.filter((image) => !image.deleted);
      const from = active.findIndex((image) => image.id === dragged);
      const to = active.findIndex((image) => image.id === target);

      if (from < 0 || to < 0) {
        return current;
      }

      const nextActive = [...active];
      const [item] = nextActive.splice(from, 1);

      if (!item) {
        return current;
      }

      nextActive.splice(to, 0, item);

      return [...nextActive, ...current.filter((image) => image.deleted)];
    });
  }

  function reorderWithKeyboard(event: KeyboardEvent<HTMLElement>, id: string) {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      move(id, -1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      move(id, 1);
    }
  }

  function remove(id: string) {
    if (!window.confirm(t.photos.deleteConfirm)) {
      return;
    }

    uploads?.markDirty();
    setImages((current) =>
      current.map((image) =>
        image.id === id ? { ...image, deleted: true, isCover: false } : image,
      ),
    );

    // Keep a valid cover among the remaining photos.
    setImages((current) => {
      const active = current.filter((image) => !image.deleted);

      if (active.length === 0 || active.some((image) => image.isCover)) {
        return current;
      }

      return current.map((image) => ({
        ...image,
        isCover: image.id === active[0]?.id,
      }));
    });
  }

  async function upload(file: File) {
    setUploadError(null);
    setFailedJobId(null);
    setUploadMessage(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setUploadError(t.photos.mimeRejected);

      return;
    }

    if (file.size > MAX_BYTES) {
      setUploadError(t.photos.tooLarge);

      return;
    }

    setUploading(true);
    uploads?.begin();

    try {
      const request = await requestUploadAction(listingId, file.type, unitId);

      if (!request.ok) {
        setUploadError(request.message);

        return;
      }

      const put = await fetch(request.uploadUrl, {
        method: "PUT",
        headers: { "content-type": file.type },
        body: file,
      });

      if (!put.ok) {
        setUploadError(t.photos.jobFailed);
        setFailedJobId(request.jobId);

        return;
      }

      const processed = await fetch("/api/admin/media/process", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jobId: request.jobId }),
      });

      if (!processed.ok) {
        setUploadError(t.photos.jobFailed);
        setFailedJobId(request.jobId);

        return;
      }

      const result = (await processed.json()) as {
        status: string;
        image?: PhotoManagerImage;
      };

      if (result.image) {
        uploads?.markDirty();
        setImages((current) => [
          ...current,
          { ...result.image!, deleted: false },
        ]);
      }

      setUploadMessage(t.photos.jobReady);
    } catch {
      setUploadError(t.photos.jobFailed);
    } finally {
      setUploading(false);
      uploads?.end();

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function retry(jobId: string) {
    setUploading(true);
    uploads?.begin();
    setUploadError(null);

    try {
      const processed = await fetch("/api/admin/media/process", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jobId }),
      });

      if (!processed.ok) {
        setUploadError(t.photos.jobFailed);

        return;
      }

      const result = (await processed.json()) as {
        status: string;
        image?: PhotoManagerImage;
      };

      if (result.image) {
        uploads?.markDirty();
        setImages((current) => [
          ...current,
          { ...result.image!, deleted: false },
        ]);
      }

      setFailedJobId(null);
      setUploadMessage(t.photos.jobReady);
    } catch {
      setUploadError(t.photos.jobFailed);
    } finally {
      setUploading(false);
      uploads?.end();
    }
  }

  const imagePayload = images.map((image) => ({
    id: image.id,
    altVi: image.altVi,
    altEn: image.altEn,
    isCover: image.isCover,
    deleted: image.deleted,
  }));
  const isUnit = Boolean(unitId);
  const payload = isUnit ? { unitId, images: imagePayload } : imagePayload;
  const sectionId = isUnit ? `unit-photos-${unitId}` : "photos";
  const headingId = `${sectionId}-heading`;

  const canUpload = Boolean(listingId) && uploadEnabled;
  // Photos need a saved listing id, so creation shows a callout that saves the
  // draft and lands on this same section instead of an inert empty manager.
  const isCreateStep = mode === "create" && !listingId;

  return (
    <section
      id={sectionId}
      aria-labelledby={headingId}
      className="scroll-mt-6 rounded-xl border border-border bg-card p-4 shadow-card sm:p-6"
    >
      <input
        type="hidden"
        name={isUnit ? "unitImages" : "images"}
        value={JSON.stringify(payload)}
      />

      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2
            id={headingId}
            className="font-display text-lg font-semibold text-ink"
          >
            {isUnit ? t.units.photos : t.photos.title}
          </h2>
          <p className="mt-1 max-w-2xl text-xs text-muted-foreground">
            {isUnit ? t.units.photosDescription : t.photos.description}
          </p>
        </div>

        {canUpload ? (
          <label
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "cursor-pointer",
              uploading && "pointer-events-none opacity-50",
            )}
          >
            <ImageUpIcon aria-hidden="true" />
            {uploading ? t.photos.uploading : t.photos.upload}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={uploading}
              onChange={(event) => {
                const file = event.target.files?.[0];

                if (file) {
                  void upload(file);
                }
              }}
            />
          </label>
        ) : null}
      </div>

      {isCreateStep ? null : (
        <>
          <p className="mt-1 text-xs text-muted-foreground">
            {uploadEnabled ? t.photos.uploadHint : t.photos.uploadUnavailable}
          </p>
          {visible.length > 1 ? (
            <p className="mt-1 text-xs text-muted-foreground">
              {t.photos.reorderHint}
            </p>
          ) : null}
        </>
      )}

      {uploadError ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-destructive">
            {uploadError}
          </p>
          {failedJobId ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploading}
              onClick={() => void retry(failedJobId)}
            >
              {t.photos.retry}
            </Button>
          ) : null}
        </div>
      ) : null}

      {uploadMessage && !uploadError ? (
        <p role="status" className="mt-3 text-sm text-success">
          {uploadMessage}
        </p>
      ) : null}

      {jobs.length > 0 ? (
        <div className="mt-4 rounded-md border border-border bg-muted/40 px-3 py-2">
          <h3 className="text-xs font-semibold text-ink">{t.photos.upload}</h3>
          <ul className="mt-1 space-y-1">
            {jobs.map((job) => (
              <li
                key={job.id}
                className="flex flex-wrap items-center gap-2 text-xs"
              >
                <span className="font-mono text-muted-foreground">
                  {job.originalKey.split("/").at(-1)}
                </span>
                <span
                  className={
                    job.status === "failed"
                      ? "text-destructive"
                      : "text-muted-foreground"
                  }
                >
                  {jobStatusLabel(job, t)}
                </span>
                {job.status === "failed" ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={uploading}
                    onClick={() => void retry(job.id)}
                  >
                    {t.photos.retry}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {isCreateStep ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed border-border px-3 py-4">
          <p className="text-sm text-muted-foreground">
            {uploadEnabled ? t.photos.addAfterSave : t.photos.uploadUnavailable}
          </p>
          {uploadEnabled ? (
            <SubmitButton
              name="intent"
              value="draft-photos"
              size="sm"
              pendingLabel={t.editor.savingChanges}
            >
              {t.editor.saveAndAddPhotos}
            </SubmitButton>
          ) : null}
        </div>
      ) : visible.length === 0 ? (
        <p className="mt-4 rounded-md border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
          {t.photos.empty}
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {visible.map((image) => (
            <li
              key={image.id}
              className={cn(
                "grid gap-3 rounded-lg border border-border p-3 transition-colors sm:grid-cols-[6rem_minmax(0,1fr)]",
                draggedId === image.id && "opacity-50",
                dragOverId === image.id &&
                  draggedId !== image.id &&
                  "border-ring bg-muted/40",
              )}
              onDragOver={(event) => {
                event.preventDefault();
                setDragOverId((current) =>
                  current === image.id ? current : image.id,
                );
              }}
              onDragLeave={() =>
                setDragOverId((current) =>
                  current === image.id ? null : current,
                )
              }
              onDrop={(event) => {
                event.preventDefault();

                if (draggedId) {
                  reorder(draggedId, image.id);
                }

                setDraggedId(null);
                setDragOverId(null);
              }}
            >
              <div className="relative h-18 w-24 overflow-hidden rounded-md bg-muted">
                {image.url ? (
                  <RemoteImage
                    src={image.url}
                    alt={image.altEn || image.altVi}
                    width={image.width || 1200}
                    height={image.height || 800}
                    sizes="96px"
                    className="size-full"
                  />
                ) : null}
                {image.isCover ? (
                  <span className="absolute top-1 left-1 rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-semibold text-brand-foreground">
                    {t.photos.cover}
                  </span>
                ) : null}
                {image.pending ? (
                  <span className="absolute right-1 bottom-1 rounded-full bg-highlight px-1.5 py-0.5 text-[10px] font-semibold text-highlight-foreground">
                    {t.photos.pending}
                  </span>
                ) : null}
              </div>

              <div className="min-w-0 space-y-2">
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor={`alt-vi-${image.id}`}>
                      {t.photos.altVi}
                    </Label>
                    <Input
                      id={`alt-vi-${image.id}`}
                      value={image.altVi}
                      onChange={(event) =>
                        updateImage(image.id, { altVi: event.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`alt-en-${image.id}`}>
                      {t.photos.altEn}
                    </Label>
                    <Input
                      id={`alt-en-${image.id}`}
                      value={image.altEn}
                      onChange={(event) =>
                        updateImage(image.id, { altEn: event.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    draggable
                    aria-label={t.photos.reorder}
                    title={t.photos.reorder}
                    onDragStart={(event) => {
                      setDraggedId(image.id);
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", image.id);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDragOverId(null);
                    }}
                    onKeyDown={(event) => reorderWithKeyboard(event, image.id)}
                    className="inline-flex size-8 cursor-grab items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none active:cursor-grabbing"
                  >
                    <GripVerticalIcon aria-hidden="true" className="size-4" />
                  </button>
                  {!image.isCover ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => makeCover(image.id)}
                    >
                      <StarIcon aria-hidden="true" />
                      {t.photos.makeCover}
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label={t.photos.delete}
                    title={t.photos.delete}
                    onClick={() => remove(image.id)}
                  >
                    <Trash2Icon aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
