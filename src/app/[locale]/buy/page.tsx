import type { Metadata } from "next";

import { SearchResultsPage } from "@/components/search/search-results-page";
import { resolveLocale } from "@/i18n/resolve-locale";
import { buildResultsMetadata } from "@/lib/seo/results-metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/buy">): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);

  return buildResultsMetadata(locale, "sale");
}

export default async function BuyPage({
  params,
  searchParams,
}: PageProps<"/[locale]/buy">) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);

  return (
    <SearchResultsPage
      kind="sale"
      locale={locale}
      searchParams={searchParams}
    />
  );
}
