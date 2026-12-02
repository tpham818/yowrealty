import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { LegalDocument } from "@/components/layout/legal-document";
import { resolveLocale } from "@/i18n/resolve-locale";
import { buildMetadata } from "@/lib/seo/metadata";

const SECTIONS = [
  "use",
  "listings",
  "noAdvice",
  "ip",
  "liability",
  "contact",
] as const;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/terms">): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);
  const seo = await getTranslations({ locale, namespace: "seo" });

  return buildMetadata({
    locale,
    title: seo("termsTitle"),
    description: seo("termsDescription"),
    path: "/terms",
  });
}

export default async function TermsPage({
  params,
}: PageProps<"/[locale]/terms">) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);

  return <LegalDocument locale={locale} kind="terms" sections={SECTIONS} />;
}
