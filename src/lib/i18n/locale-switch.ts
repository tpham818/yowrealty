import { routing, type Locale } from "@/i18n/routing";

export function getOtherLocale(locale: Locale): Locale {
  return (
    routing.locales.find((candidate) => candidate !== locale) ??
    routing.defaultLocale
  );
}

function isLocale(value: string | undefined): value is Locale {
  return routing.locales.some((locale) => locale === value);
}

/**
 * Build the equivalent URL in another locale while preserving the path and
 * query string. `/vi/buy?beds=2` → `/en/buy?beds=2`.
 *
 * `search` accepts either a raw string (`beds=2` or `?beds=2`) or
 * `URLSearchParams`. When `targetLocale` is omitted the other locale is used.
 */
export function getLocaleSwitchHref(
  pathname: string,
  search: string | URLSearchParams = "",
  targetLocale?: Locale,
): string {
  const normalizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const segments = normalizedPath.split("/");
  const currentLocale = segments[1];

  const hasLocalePrefix = isLocale(currentLocale);
  const rest = hasLocalePrefix
    ? segments.slice(2).join("/")
    : segments.slice(1).join("/");
  const cleanRest = rest.replace(/\/+$/, "");

  const locale =
    targetLocale ??
    (hasLocalePrefix ? getOtherLocale(currentLocale) : routing.defaultLocale);

  const query =
    typeof search === "string" ? search.replace(/^\?/, "") : search.toString();

  return `/${locale}${cleanRest ? `/${cleanRest}` : ""}${query ? `?${query}` : ""}`;
}
