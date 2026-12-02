import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { LegalDocument } from "@/components/layout/legal-document";
import { resolveLocale } from "@/i18n/resolve-locale";
import { buildMetadata } from "@/lib/seo/metadata";

const SECTIONS = [
  "collect",
  "use",
  "sharing",
  "analytics",
  "rights",
  "contact",
] as const;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/privacy">): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);
  const seo = await getTranslations({ locale, namespace: "seo" });

  return buildMetadata({
    locale,
    title: seo("privacyTitle"),
    description: seo("privacyDescription"),
    path: "/privacy",
  });
}

export default async function PrivacyPage({
  params,
}: PageProps<"/[locale]/privacy">) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);

  return <LegalDocument locale={locale} kind="privacy" sections={SECTIONS} />;
}
