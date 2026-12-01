import type { Metadata } from "next";

import { SearchResultsPage } from "@/components/search/search-results-page";
import { resolveLocale } from "@/i18n/resolve-locale";
import { buildResultsMetadata } from "@/lib/seo/results-metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/rent">): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);

  return buildResultsMetadata(locale, "rent");
}

export default async function RentPage({
  params,
  searchParams,
}: PageProps<"/[locale]/rent">) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);

  return (
    <SearchResultsPage
      kind="rent"
      locale={locale}
      searchParams={searchParams}
    />
  );
}
