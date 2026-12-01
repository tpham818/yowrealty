import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ContactForm } from "@/components/contact/contact-form";
import { ContactFormSkeleton } from "@/components/contact/contact-form-skeleton";
import { ContactIntro } from "@/components/contact/contact-intro";
import { resolveLocale } from "@/i18n/resolve-locale";
import type { Locale } from "@/i18n/routing";
import type { ContactListingContext } from "@/lib/contact/types";
import { getListingBySlugCached } from "@/lib/listings/queries";

type ContactPageProps = PageProps<"/[locale]/contact">;

export async function generateMetadata({
  params,
}: ContactPageProps): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);
  const seo = await getTranslations({ locale, namespace: "seo" });

  const title = seo("contactTitle");
  const description = seo("contactDescription");

  return {
    title,
    description,
    alternates: {
      canonical: `/${locale}/contact`,
      languages: {
        vi: "/vi/contact",
        en: "/en/contact",
        "x-default": "/vi/contact",
      },
    },
    openGraph: {
      type: "website",
      siteName: seo("siteName"),
      title,
      description,
      url: `/${locale}/contact`,
      locale: locale === "vi" ? "vi_VN" : "en_US",
      alternateLocale: locale === "vi" ? ["en_US"] : ["vi_VN"],
    },
  };
}

async function ContactFormSection({
  locale,
  searchParams,
}: {
  locale: Locale;
  searchParams: ContactPageProps["searchParams"];
}) {
  const { listing: rawListing } = await searchParams;
  const rawSlug = Array.isArray(rawListing) ? rawListing[0] : rawListing;
  const slug = rawSlug?.trim() ?? "";
  const listing = slug.length > 0 ? await getListingBySlugCached(slug) : null;
  const context: ContactListingContext | null = listing
    ? { slug: listing.slug, title: listing.title[locale] }
    : null;
  const footerT = await getTranslations({ locale, namespace: "footer" });

  return (
    <ContactForm locale={locale} listing={context} phone={footerT("phone")} />
  );
}

export default async function ContactPage({
  params,
  searchParams,
}: ContactPageProps) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);

  return (
    <div className="mx-auto w-full max-w-page px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start lg:gap-14">
        <ContactIntro locale={locale} />

        <Suspense fallback={<ContactFormSkeleton />}>
          <ContactFormSection locale={locale} searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
