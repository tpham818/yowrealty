import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { HomeContactCta } from "@/components/home/contact-cta";
import { HomeFeaturedListings } from "@/components/home/featured-listings";
import { HomeHero } from "@/components/home/hero";
import { HomeStats } from "@/components/home/stats";
import { resolveLocale } from "@/i18n/resolve-locale";
import { IMAGES } from "@/lib/data/images";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);

  const seo = await getTranslations({ locale, namespace: "seo" });
  const hero = await getTranslations({ locale, namespace: "home.hero" });
  const heroImage = {
    url: IMAGES.coastAerial.url,
    alt: hero("imageAlt"),
  };

  return {
    title: { absolute: seo("title") },
    description: seo("description"),
    alternates: {
      canonical: `/${locale}`,
      languages: {
        vi: "/vi",
        en: "/en",
        "x-default": "/vi",
      },
    },
    openGraph: {
      type: "website",
      siteName: seo("siteName"),
      title: seo("title"),
      description: seo("description"),
      url: `/${locale}`,
      locale: locale === "vi" ? "vi_VN" : "en_US",
      alternateLocale: locale === "vi" ? ["en_US"] : ["vi_VN"],
      images: [heroImage],
    },
  };
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);

  return (
    <>
      <HomeHero locale={locale} />
      <HomeStats locale={locale} />
      <HomeFeaturedListings locale={locale} />
      <HomeContactCta locale={locale} />
    </>
  );
}
