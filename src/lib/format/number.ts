import type { Locale } from "@/i18n/routing";

const INTL_LOCALES: Record<Locale, string> = {
  vi: "vi-VN",
  en: "en-US",
};

/** Map an app locale to the BCP 47 tag used for `Intl` formatting. */
export function toIntlLocale(locale: Locale): string {
  return INTL_LOCALES[locale];
}

/**
 * Locale-aware number formatting. Always pass the locale explicitly so the
 * server and client render identical output.
 */
export function formatNumber(
  value: number,
  locale: Locale,
  options: Intl.NumberFormatOptions = {},
): string {
  return new Intl.NumberFormat(toIntlLocale(locale), options).format(value);
}
