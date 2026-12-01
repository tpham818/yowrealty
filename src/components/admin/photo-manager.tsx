"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ImageUpIcon,
  StarIcon,
  Trash2Icon,
} from "lucide-react";

import {
  deleteImageAction,
  moveImageAction,
  saveImageAltsAction,
  setCoverImageAction,
} from "@/app/admin/actions/listings";
import { requestUploadAction } from "@/app/admin/actions/media";
import { SubmitButton } from "@/components/admin/submit-button";
import { RemoteImage } from "@/components/media/remote-image";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ADMIN_FORM_IDLE, type AdminFormState } from "@/lib/admin/action-types";
import type { AdminMessages } from "@/lib/admin/messages";
import type { AdminImage, AdminMediaJob } from "@/lib/admin/types";
import { cn } from "@/lib/utils";

export interface PhotoManagerImage extends AdminImage {
  url: string;
}

type Action = (
  previous: AdminFormState,
  formData: FormData,
) => Promise<AdminFormState>;

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 15 * 1024 * 1024;

function ImageActionForm({
  action,
  listingId,
  imageId,
  direction,
  label,
  icon,
  confirmText,
  variant = "ghost",
}: {
  action: Action;
  listingId: string;
  imageId: string;
  direction?: "up" | "down";
  label: string;
  icon: "up" | "down" | "cover" | "delete";
  confirmText?: string;
  variant?: "ghost" | "outline";
}) {
  const router = useRouter();
  const [state, formAction] = useActionState(action, ADMIN_FORM_IDLE);

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
    }
  }, [state, router]);

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (confirmText && !window.confirm(confirmText)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={listingId} />
      <input type="hidden" name="imageId" value={imageId} />
      {direction ? (
        <input type="hidden" name="direction" value={direction} />
      ) : null}
      <SubmitButton
        variant={variant}
        size="icon-sm"
        aria-label={label}
        title={label}
      >
        {icon === "up" ? (
          <ArrowUpIcon aria-hidden="true" />
        ) : icon === "down" ? (
          <ArrowDownIcon aria-hidden="true" />
        ) : icon === "cover" ? (
          <StarIcon aria-hidden="true" />
        ) : (
          <Trash2Icon aria-hidden="true" />
        )}
      </SubmitButton>
    </form>
  );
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

export function PhotoManager({
  listingId,
  images: initialImages,
  jobs,
  t,
  uploadEnabled,
}: {
  listingId: string;
  images: PhotoManagerImage[];
  jobs: AdminMediaJob[];
  t: AdminMessages;
  uploadEnabled: boolean;
}) {
  const router = useRouter();
  const [images, setImages] = useState(initialImages);
  const [state, formAction] = useActionState(
    saveImageAltsAction,
    ADMIN_FORM_IDLE,
  );
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [failedJobId, setFailedJobId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
    }
  }, [state, router]);

  const alts = images.map(({ id, altVi, altEn }) => ({ id, altVi, altEn }));

  async function upload(file: File) {
    setUploadError(null);
    setFailedJobId(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setUploadError(t.photos.mimeRejected);

      return;
    }

    if (file.size > MAX_BYTES) {
      setUploadError(t.photos.tooLarge);

      return;
    }

    setUploading(true);

    try {
      const request = await requestUploadAction(listingId, file.type);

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
        router.refresh();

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
        router.refresh();

        return;
      }

      setUploadMessage(t.photos.jobReady);
      router.refresh();
    } catch {
      setUploadError(t.photos.jobFailed);
    } finally {
      setUploading(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function retry(jobId: string) {
    setUploading(true);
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

      setFailedJobId(null);
      setUploadMessage(t.photos.jobReady);
      router.refresh();
    } catch {
      setUploadError(t.photos.jobFailed);
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink">
            {t.photos.title}
          </h2>
          <p className="mt-1 max-w-2xl text-xs text-muted-foreground">
            {t.photos.description}
          </p>
        </div>

        {uploadEnabled ? (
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

      <p className="mt-1 text-xs text-muted-foreground">
        {uploadEnabled ? t.photos.uploadHint : t.photos.uploadUnavailable}
      </p>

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

      {images.length === 0 ? (
        <p className="mt-4 rounded-md border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
          {t.photos.empty}
        </p>
      ) : (
        <form action={formAction} className="mt-4 space-y-3">
          <input type="hidden" name="id" value={listingId} />
          <input type="hidden" name="images" value={JSON.stringify(alts)} />

          <ul className="space-y-3">
            {images.map((image) => (
              <li
                key={image.id}
                className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-[6rem_minmax(0,1fr)]"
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
                          setImages((current) =>
                            current.map((candidate) =>
                              candidate.id === image.id
                                ? { ...candidate, altVi: event.target.value }
                                : candidate,
                            ),
                          )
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
                          setImages((current) =>
                            current.map((candidate) =>
                              candidate.id === image.id
                                ? { ...candidate, altEn: event.target.value }
                                : candidate,
                            ),
                          )
                        }
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {!image.isCover ? (
                      <ImageActionForm
                        action={setCoverImageAction}
                        listingId={listingId}
                        imageId={image.id}
                        label={t.photos.makeCover}
                        icon="cover"
                      />
                    ) : null}
                    <ImageActionForm
                      action={moveImageAction}
                      listingId={listingId}
                      imageId={image.id}
                      direction="up"
                      label={t.photos.moveUp}
                      icon="up"
                    />
                    <ImageActionForm
                      action={moveImageAction}
                      listingId={listingId}
                      imageId={image.id}
                      direction="down"
                      label={t.photos.moveDown}
                      icon="down"
                    />
                    <ImageActionForm
                      action={deleteImageAction}
                      listingId={listingId}
                      imageId={image.id}
                      label={t.photos.delete}
                      icon="delete"
                      confirmText={t.photos.deleteConfirm}
                      variant="outline"
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton pendingLabel={t.photos.saving}>
              {t.photos.save}
            </SubmitButton>
            {state.status === "success" && state.message ? (
              <p role="status" className="text-sm font-medium text-success">
                {state.message}
              </p>
            ) : null}
            {state.status === "error" && state.message ? (
              <p role="alert" className="text-sm font-medium text-destructive">
                {state.message}
              </p>
            ) : null}
          </div>
        </form>
      )}
    </section>
  );
}
