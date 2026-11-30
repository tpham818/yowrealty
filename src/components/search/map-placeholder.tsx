import { MapIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

/**
 * Placeholder for the map slot until YOW-0010 supplies MapLibre. It owns the
 * full height of its slot so the desktop split and the mobile sheet already
 * behave like the final layout.
 */
export function MapPlaceholder({ className }: { className?: string }) {
  const t = useTranslations("filters.map");

  return (
    <div
      className={cn(
        "relative flex h-full min-h-64 items-center justify-center overflow-hidden bg-muted",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 [background-image:linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] [background-size:48px_48px] opacity-40"
      />

      <div className="relative mx-6 flex max-w-sm flex-col items-center gap-3 rounded-xl border border-border bg-card/90 p-6 text-center shadow-card backdrop-blur-sm">
        <span className="flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <MapIcon aria-hidden="true" className="size-6" />
        </span>
        <p className="font-display text-lg font-semibold text-ink">
          {t("placeholderTitle")}
        </p>
        <p className="text-sm text-muted-foreground">
          {t("placeholderDescription")}
        </p>
      </div>
    </div>
  );
}
