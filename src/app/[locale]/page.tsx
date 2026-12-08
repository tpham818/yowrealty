import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { HomeContactCta } from "@/components/home/contact-cta";
import { HomeFeaturedListings } from "@/components/home/featured-listings";
import { HomeFeaturedListingsSkeleton } from "@/components/home/featured-listings-skeleton";
import { HomeHero } from "@/components/home/hero";
import { HomeTrustBar } from "@/components/home/trust-bar";
import { resolveLocale } from "@/i18n/resolve-locale";
import { buildMetadata } from "@/lib/seo/metadata";
import { buildOrganizationStructuredData } from "@/lib/seo/organization-json-ld";
import { serializeJsonLd } from "@/lib/seo/listing-json-ld";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);

  const seo = await getTranslations({ locale, namespace: "seo" });

  return buildMetadata({
    locale,
    title: seo("title"),
    description: seo("description"),
    path: "/",
    absoluteTitle: true,
  });
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);
  const [seo, footer] = await Promise.all([
    getTranslations({ locale, namespace: "seo" }),
    getTranslations({ locale, namespace: "footer" }),
  ]);
  const organization = buildOrganizationStructuredData(locale, {
    name: seo("siteName"),
    description: seo("description"),
    phone: footer("phone"),
    email: footer("email"),
    address: footer("address"),
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(organization) }}
      />

      <HomeHero locale={locale} />
      <HomeTrustBar locale={locale} />
      <Suspense fallback={<HomeFeaturedListingsSkeleton />}>
        <HomeFeaturedListings locale={locale} />
      </Suspense>
      <HomeContactCta locale={locale} />
    </>
  );
}
