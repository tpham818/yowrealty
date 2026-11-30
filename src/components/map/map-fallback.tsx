"use client";

import { useTranslations } from "next-intl";
import { MapPinOffIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface MapFallbackProps {
  resultCount: number;
  onRetry: () => void;
  /** The detail-page preview has no list beside it, so it drops the count. */
  variant?: "results" | "preview";
  className?: string;
}

/**
 * Shown instead of the map when the PMTiles archive is missing or blocked.
 * The results list keeps working; attribution remains visible because the
 * basemap data still derives from OSM even when loading fails.
 */
export function MapFallback({
  resultCount,
  onRetry,
  variant = "results",
  className,
}: MapFallbackProps) {
  const t = useTranslations("filters.map");
  const isPreview = variant === "preview";

  return (
    <div
      role="status"
      className={cn(
        "flex h-full w-full flex-col items-center justify-center gap-3 bg-muted px-6 py-10 text-center",
        className,
      )}
    >
      <span className="flex size-12 items-center justify-center rounded-full bg-card text-muted-foreground shadow-card">
        <MapPinOffIcon aria-hidden="true" className="size-6" />
      </span>

      <div className="space-y-1">
        <p className="font-display text-lg font-semibold text-ink">
          {t(isPreview ? "previewFallbackTitle" : "fallbackTitle")}
        </p>
        <p className="max-w-sm text-sm text-muted-foreground">
          {t(isPreview ? "previewFallbackDescription" : "fallbackDescription")}
        </p>
      </div>

      {isPreview ? null : (
        <p className="text-sm font-medium text-ink tabular-nums">
          {t("fallbackCount", { count: resultCount })}
        </p>
      )}

      <Button type="button" variant="outline" onClick={onRetry}>
        {t("retry")}
      </Button>

      <p className="text-xs text-muted-foreground">
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2 hover:text-ink"
        >
          © OpenStreetMap contributors
        </a>
        {" · "}
        <a
          href="https://protomaps.com"
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2 hover:text-ink"
        >
          Protomaps
        </a>
      </p>
    </div>
  );
}
