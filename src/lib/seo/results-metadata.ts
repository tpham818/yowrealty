import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import type { ListingKind } from "@/types/listing";

/**
 * Static metadata for the buy/rent results routes.
 *
 * The canonical always points at the bare route: filtered query strings render
 * the same HTML (YOW-0007) and should not be indexed as separate pages.
 */
export async function buildResultsMetadata(
  locale: Locale,
  kind: ListingKind,
): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "seo" });
  const path = kind === "sale" ? "/buy" : "/rent";
  const title = kind === "sale" ? t("buyTitle") : t("rentTitle");
  const description =
    kind === "sale" ? t("buyDescription") : t("rentDescription");
  const siteName = t("siteName");

  return {
    title,
    description,
    alternates: {
      canonical: `/${locale}${path}`,
      languages: {
        vi: `/vi${path}`,
        en: `/en${path}`,
        "x-default": `/vi${path}`,
      },
    },
    openGraph: {
      type: "website",
      siteName,
      title,
      description,
      url: `/${locale}${path}`,
      locale: locale === "vi" ? "vi_VN" : "en_US",
      alternateLocale: locale === "vi" ? ["en_US"] : ["vi_VN"],
    },
  };
}
