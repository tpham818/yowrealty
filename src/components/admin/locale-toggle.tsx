"use client";

import { usePathname } from "next/navigation";

import { setAdminLocaleAction } from "@/app/admin/actions/auth";
import type { AdminLocale } from "@/lib/admin/messages";
import { cn } from "@/lib/utils";

export interface LocaleToggleProps {
  locale: AdminLocale;
  label: string;
  names: Record<AdminLocale, string>;
  className?: string;
}

/**
 * VI/EN toggle persisted in `yow_admin_locale`.
 *
 * It is a real form post to a Server Action, so it works without client state
 * and the server-rendered language matches the cookie on the next request. No
 * `/admin/vi` URL prefix exists.
 */
export function LocaleToggle({
  locale,
  label,
  names,
  className,
}: LocaleToggleProps) {
  const pathname = usePathname();

  return (
    <form
      action={setAdminLocaleAction}
      aria-label={label}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full border border-border bg-card p-0.5",
        className,
      )}
    >
      <input type="hidden" name="path" value={pathname} />

      {(["vi", "en"] as const).map((option) => (
        <button
          key={option}
          type="submit"
          name="locale"
          value={option}
          aria-pressed={locale === option}
          className={cn(
            "rounded-full px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none",
            locale === option
              ? "bg-brand text-brand-foreground"
              : "text-muted-foreground hover:text-ink",
          )}
        >
          {option.toUpperCase()}
          <span className="sr-only"> — {names[option]}</span>
        </button>
      ))}
    </form>
  );
}
