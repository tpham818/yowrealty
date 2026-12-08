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

const isoDateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Convert a timestamp to the calendar date in Da Nang (UTC+7).
 *
 * Blog publish dates are displayed as date-only values. Using the local date
 * avoids showing the previous day when a post is published just after
 * midnight in Vietnam.
 */
export function toIsoDate(date: Date): string {
  const parts = isoDateFormatter.formatToParts(date);
  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );

  return `${values.year}-${values.month}-${values.day}`;
}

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
