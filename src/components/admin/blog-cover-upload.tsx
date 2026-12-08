"use client";

import { useRef, useState } from "react";
import { ImageUpIcon, Loader2Icon, Trash2Icon } from "lucide-react";

import { requestBlogCoverUploadAction } from "@/app/admin/actions/media";
import { Button } from "@/components/ui/button";
import type { AdminMessages } from "@/lib/admin/messages";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 15 * 1024 * 1024;

export interface BlogCoverUploadProps {
  t: AdminMessages;
  uploadEnabled: boolean;
  hasCover: boolean;
  onUploaded: (key: string) => void;
  onRemove: () => void;
}

/**
 * Single-file uploader for blog covers.
 *
 * The file goes to the private `originals/blog/` folder, then the processing
 * route writes derivatives to the public `blog/` folder and returns the stored
 * key. The key is written into the form's cover field, so the existing Save
 * action persists it with the post.
 */
export function BlogCoverUpload({
  t,
  uploadEnabled,
  hasCover,
  onUploaded,
  onRemove,
}: BlogCoverUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const labels = t.blog.editor.cover;

  async function handleFile(file: File) {
    setMessage(null);
    setError(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError(labels.mimeRejected);

      return;
    }

    if (file.size > MAX_BYTES) {
      setError(labels.tooLarge);

      return;
    }

    setUploading(true);

    try {
      const request = await requestBlogCoverUploadAction(file.type);

      if (!request.ok) {
        setError(request.message);

        return;
      }

      const put = await fetch(request.uploadUrl, {
        method: "PUT",
        headers: { "content-type": file.type },
        body: file,
      });

      if (!put.ok) {
        setError(labels.failed);

        return;
      }

      const processed = await fetch("/api/admin/media/blog-cover", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key: request.key }),
      });

      const result = (await processed.json()) as {
        status?: string;
        key?: string;
      };

      if (!processed.ok || !result.key) {
        setError(labels.failed);

        return;
      }

      onUploaded(result.key);
      setMessage(labels.ready);
    } catch {
      setError(labels.failed);
    } finally {
      setUploading(false);

      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  return (
    <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <ImageUpIcon aria-hidden="true" className="size-4" />
          </span>
          <div>
            <p className="text-sm font-medium text-ink">{labels.upload}</p>
            <p className="text-xs text-muted-foreground">{labels.hint}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => inputRef.current?.click()}
            disabled={uploading || !uploadEnabled}
          >
            {uploading ? (
              <>
                <Loader2Icon
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                />
                {labels.uploading}
              </>
            ) : (
              <>
                <ImageUpIcon aria-hidden="true" />
                {labels.button}
              </>
            )}
          </Button>

          {hasCover ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onRemove}
              disabled={uploading}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2Icon aria-hidden="true" />
              {labels.remove}
            </Button>
          ) : null}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];

          if (file) {
            void handleFile(file);
          }
        }}
      />

      {!uploadEnabled ? (
        <p className="mt-2 text-xs text-muted-foreground">
          {labels.uploadUnavailable}
        </p>
      ) : null}
      {message ? (
        <p role="status" className="mt-2 text-xs font-medium text-ink">
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
