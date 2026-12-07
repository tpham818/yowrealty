import type { Locale } from "@/i18n/routing";

/** Only same-site paths may be used as post-verification redirects. */
export function safeReportNext(value: string, locale: Locale): string {
  const next = value.trim();

  if (!next.startsWith("/") || next.startsWith("//")) {
    return `/${locale}`;
  }

  return next;
}
