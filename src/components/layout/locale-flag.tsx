import { US, VN } from "country-flag-icons/react/3x2";

import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

const FLAGS: Record<Locale, typeof VN> = { vi: VN, en: US };

/**
 * Decorative flag for a locale. The accessible name always comes from the
 * adjacent text label, so the SVG is hidden from assistive technology.
 */
export function LocaleFlag({
  locale,
  className,
}: {
  locale: Locale;
  className?: string;
}) {
  const Flag = FLAGS[locale];

  return (
    <Flag
      aria-hidden
      className={cn("h-3.5 w-5 shrink-0 rounded-[2px]", className)}
    />
  );
}
