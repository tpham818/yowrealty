"use client";

import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";

import { usePathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getLocaleSwitchHref } from "@/lib/i18n/locale-switch";

/**
 * Switch the locale prefix while keeping the current path and query string.
 * Uses the raw Next router because next-intl's router would prefix the
 * already-prefixed href a second time.
 */
export function useLocaleSwitch() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  return function switchLocale(nextLocale: Locale) {
    if (nextLocale === locale) {
      return;
    }

    const search = window.location.search;
    const href = getLocaleSwitchHref(pathname, search, nextLocale);

    router.replace(href, { scroll: false });
  };
}
