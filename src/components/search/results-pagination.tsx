import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

export interface ResultsPaginationProps {
  locale: Locale;
  page: number;
  totalPages: number;
  previousHref: string | null;
  nextHref: string | null;
}

const BUTTON_CLASSES =
  "inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none";

/**
 * Previous/next links for keyset pagination. The server supplies the hrefs
 * (current filters + cursor/trail), so the links are plain navigations and the
 * results stay fully server-rendered.
 */
export async function ResultsPagination({
  locale,
  page,
  totalPages,
  previousHref,
  nextHref,
}: ResultsPaginationProps) {
  const t = await getTranslations({ locale, namespace: "filters.pagination" });

  if (totalPages <= 1) {
    return null;
  }

  return (
    <nav
      aria-label={t("label")}
      className="flex items-center justify-between gap-3 pt-1"
    >
      {previousHref ? (
        <Link href={previousHref} rel="prev" className={BUTTON_CLASSES}>
          <ChevronLeftIcon aria-hidden="true" className="size-4" />
          {t("previous")}
        </Link>
      ) : (
        <span
          aria-hidden="true"
          className={cn(BUTTON_CLASSES, "pointer-events-none opacity-40")}
        >
          <ChevronLeftIcon aria-hidden="true" className="size-4" />
          {t("previous")}
        </span>
      )}

      <p className="text-sm text-muted-foreground tabular-nums">
        {t("pageOf", { page, totalPages })}
      </p>

      {nextHref ? (
        <Link href={nextHref} rel="next" className={BUTTON_CLASSES}>
          {t("next")}
          <ChevronRightIcon aria-hidden="true" className="size-4" />
        </Link>
      ) : (
        <span
          aria-hidden="true"
          className={cn(BUTTON_CLASSES, "pointer-events-none opacity-40")}
        >
          {t("next")}
          <ChevronRightIcon aria-hidden="true" className="size-4" />
        </span>
      )}
    </nav>
  );
}
