import type { Locale } from "@/i18n/routing";

const dateFormatters: Record<Locale, Intl.DateTimeFormat> = {
  vi: new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }),
  en: new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }),
};

/**
 * Format a fixture date (`YYYY-MM-DD`) for display. Dates are parsed at UTC
 * midnight and formatted in UTC so the server and any client render match.
 * Malformed values fall back to the original string rather than "Invalid Date".
 */
export function formatDate(isoDate: string, locale: Locale): string {
  const date = new Date(`${isoDate}T00:00:00Z`);

  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }

  return dateFormatters[locale].format(date);
}
