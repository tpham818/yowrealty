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
import { buildMetadata } from "@/lib/seo/metadata";

type ContactPageProps = PageProps<"/[locale]/contact">;

// Turnstile can take ~8s and Resend another ~10s before the action returns.
export const maxDuration = 30;

export async function generateMetadata({
  params,
}: ContactPageProps): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);
  const seo = await getTranslations({ locale, namespace: "seo" });

  return buildMetadata({
    locale,
    title: seo("contactTitle"),
    description: seo("contactDescription"),
    path: "/contact",
  });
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
