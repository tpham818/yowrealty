import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import type { ListingKind } from "@/types/listing";

import { buildMetadata } from "./metadata";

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

  return buildMetadata({ locale, title, description, path });
}
