"use client";

import { useState, useTransition } from "react";
import { ArrowDownIcon, ArrowUpIcon, Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";

import {
  deleteVideoAction,
  moveVideoAction,
  updateVideoTitlesAction,
} from "@/app/admin/actions/videos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AdminMessages } from "@/lib/admin/messages";
import type { AdminVideo } from "@/lib/admin/types";
import { formatDuration } from "@/lib/format/duration";

/**
 * Video section for the listing editor (YOW-0024).
 *
 * Videos are produced offline by the import script; this panel manages the
 * committed rows (order, titles, delete, preview). It writes immediately
 * instead of waiting for the page Save because videos are not part of the
 * listing form payload.
 */
export function VideoManager({
  videos,
  t,
}: {
  videos: AdminVideo[];
  t: AdminMessages;
}) {
  const router = useRouter();
  const [items, setItems] = useState(videos);
  const [titles, setTitles] = useState<Record<string, { vi: string; en: string }>>(
    () =>
      Object.fromEntries(
        videos.map((video) => [
          video.id,
          { vi: video.titleVi, en: video.titleEn },
        ]),
      ),
  );
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(
    task: () => Promise<{ ok: boolean; message?: string }>,
    successMessage: string = t.common.saved,
  ) {
    setMessage(null);
    setError(null);
    startTransition(async () => {
      const result = await task();

      if (!result.ok) {
        setError(result.message ?? t.common.error);

        return;
      }

      setMessage(successMessage);
      router.refresh();
    });
  }

  function move(id: string, direction: "up" | "down") {
    setItems((current) => {
      const index = current.findIndex((video) => video.id === id);
      const target = direction === "up" ? index - 1 : index + 1;

      if (index < 0 || target < 0 || target >= current.length) {
        return current;
      }

      const next = [...current];
      const [item] = next.splice(index, 1);

      if (item) {
        next.splice(target, 0, item);
      }

      return next;
    });
    run(() => moveVideoAction(id, direction));
  }

  function remove(id: string) {
    if (!window.confirm(t.videos.deleteConfirm)) {
      return;
    }

    setItems((current) => current.filter((video) => video.id !== id));
    run(() => deleteVideoAction(id));
  }

  return (
    <section
      id="videos"
      aria-labelledby="videos-heading"
      className="scroll-mt-6 rounded-xl border border-border bg-card p-4 shadow-card sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2
            id="videos-heading"
            className="font-display text-lg font-semibold text-ink"
          >
            {t.videos.title}
          </h2>
          <p className="mt-1 max-w-2xl text-xs text-muted-foreground">
            {t.videos.description}
          </p>
        </div>
        <span className="rounded-full bg-muted px-2 py-1 text-xs font-semibold text-muted-foreground tabular-nums">
          {items.length}/3
        </span>
      </div>

      <p className="mt-2 rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
        {items.length >= 3 ? t.videos.limitReached : t.videos.importHint}
      </p>

      {error ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {message && !error ? (
        <p role="status" className="mt-3 text-sm text-success">
          {message}
        </p>
      ) : null}

      {items.length === 0 ? (
        <p className="mt-4 rounded-md border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
          {t.videos.empty}
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map((video) => (
            <li
              key={video.id}
              className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-[14rem_minmax(0,1fr)]"
            >
              <div className="space-y-1">
                <div className="relative aspect-video overflow-hidden rounded-md bg-ink/90">
                  {video.url ? (
                    <video
                      controls
                      playsInline
                      preload="metadata"
                      poster={video.posterUrl || undefined}
                      className="size-full object-contain"
                      aria-label={
                        titles[video.id]?.vi || video.titleVi || t.videos.title
                      }
                    >
                      <source src={video.url} type="video/mp4" />
                    </video>
                  ) : (
                    <p className="grid h-full place-items-center px-2 text-center text-xs text-brand-foreground">
                      {t.videos.loadFailed}
                    </p>
                  )}
                </div>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {video.width && video.height
                    ? `${video.width}×${video.height}`
                    : null}
                  {video.durationSeconds
                    ? ` · ${formatDuration(video.durationSeconds)}`
                    : null}
                  {video.sizeBytes
                    ? ` · ${(video.sizeBytes / 1024 / 1024).toFixed(1)} MB`
                    : null}
                </p>
              </div>

              <div className="min-w-0 space-y-2">
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor={`video-vi-${video.id}`}>
                      {t.videos.titleVi}
                    </Label>
                    <Input
                      id={`video-vi-${video.id}`}
                      value={titles[video.id]?.vi ?? ""}
                      onChange={(event) =>
                        setTitles((current) => ({
                          ...current,
                          [video.id]: {
                            vi: event.target.value,
                            en: current[video.id]?.en ?? "",
                          },
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`video-en-${video.id}`}>
                      {t.videos.titleEn}
                    </Label>
                    <Input
                      id={`video-en-${video.id}`}
                      value={titles[video.id]?.en ?? ""}
                      onChange={(event) =>
                        setTitles((current) => ({
                          ...current,
                          [video.id]: {
                            vi: current[video.id]?.vi ?? "",
                            en: event.target.value,
                          },
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={pending}
                    onClick={() =>
                      run(
                        () =>
                          updateVideoTitlesAction(
                            video.id,
                            titles[video.id]?.vi ?? "",
                            titles[video.id]?.en ?? "",
                          ),
                        t.videos.savedTitles,
                      )
                    }
                  >
                    {t.videos.saveTitles}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label={`${t.videos.moveUp}: ${video.titleVi || video.storageKey}`}
                    title={t.videos.moveUp}
                    disabled={pending || items[0]?.id === video.id}
                    onClick={() => move(video.id, "up")}
                  >
                    <ArrowUpIcon aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label={`${t.videos.moveDown}: ${video.titleVi || video.storageKey}`}
                    title={t.videos.moveDown}
                    disabled={pending || items.at(-1)?.id === video.id}
                    onClick={() => move(video.id, "down")}
                  >
                    <ArrowDownIcon aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label={t.videos.delete}
                    title={t.videos.delete}
                    disabled={pending}
                    onClick={() => remove(video.id)}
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
