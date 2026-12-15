import type { Metadata } from "next";
import { ChevronRightIcon } from "lucide-react";
import { getMessages, getTranslations } from "next-intl/server";

import { FaqExplorer } from "@/components/faq/faq-explorer";
import { RemoteImage } from "@/components/media/remote-image";
import { Link } from "@/i18n/navigation";
import { resolveLocale } from "@/i18n/resolve-locale";
import { PAGE_HERO_MEDIA } from "@/lib/data/page-hero-media";
import { buildFaqTopics, faqAnswerPlainText } from "@/lib/faq/topics";
import { buildMetadata } from "@/lib/seo/metadata";
import { serializeJsonLd } from "@/lib/seo/listing-json-ld";
import { absoluteUrl } from "@/lib/seo/site";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/faq">): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);
  const seo = await getTranslations({ locale, namespace: "seo" });

  return buildMetadata({
    locale,
    title: seo("faqTitle"),
    description: seo("faqDescription"),
    path: "/faq",
    absoluteTitle: true,
  });
}

export default async function FaqPage({ params }: PageProps<"/[locale]/faq">) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);
  const messages = await getMessages({ locale });
  const faq = messages.faq;
  const topics = buildFaqTopics(faq.categories);

  const faqStructuredData = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: topics.flatMap((topic) =>
      topic.questions.map((question) => ({
        "@type": "Question",
        name: question.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: faqAnswerPlainText(question.answer),
        },
      })),
    ),
  };

  const breadcrumbStructuredData = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: faq.breadcrumb.home,
        item: absoluteUrl(`/${locale}`),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: faq.breadcrumb.hub,
        item: absoluteUrl(`/${locale}/blog`),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: faq.breadcrumb.current,
        item: absoluteUrl(`/${locale}/faq`),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqStructuredData) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(breadcrumbStructuredData),
        }}
      />

      <section className="relative isolate flex min-h-[240px] items-center overflow-hidden bg-brand lg:min-h-[280px]">
        <RemoteImage
          src={PAGE_HERO_MEDIA.faq}
          alt={faq.heroImageAlt}
          fill
          priority
          quality={55}
          fetchPriority="high"
          sizes="100vw"
        />

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-brand via-brand/90 to-brand/40"
        />

        <div className="relative z-10 mx-auto w-full max-w-page px-4 py-14 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-4 text-brand-foreground">
            <p className="text-xs font-semibold tracking-[0.16em] uppercase opacity-80">
              {faq.eyebrow}
            </p>
            <h1 className="font-display text-4xl font-semibold text-balance sm:text-display">
              {faq.title}
            </h1>
            <p className="max-w-2xl text-base text-brand-foreground/85 sm:text-lg">
              {faq.subtitle}
            </p>
            <span
              aria-hidden="true"
              className="block h-1 w-16 rounded-full bg-highlight"
            />
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-page px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <nav aria-label={faq.breadcrumbLabel} className="pb-4">
          <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
            <li className="inline-flex items-center gap-1">
              <Link
                href="/"
                className="rounded-sm underline-offset-4 transition-colors hover:text-ink hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                {faq.breadcrumb.home}
              </Link>
              <ChevronRightIcon
                aria-hidden="true"
                className="size-3.5 shrink-0 text-border"
              />
            </li>
            <li className="inline-flex items-center gap-1">
              <Link
                href="/blog"
                className="rounded-sm underline-offset-4 transition-colors hover:text-ink hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                {faq.breadcrumb.hub}
              </Link>
              <ChevronRightIcon
                aria-hidden="true"
                className="size-3.5 shrink-0 text-border"
              />
            </li>
            <li aria-current="page" className="text-ink">
              {faq.breadcrumb.current}
            </li>
          </ol>
        </nav>

        <FaqExplorer />
      </div>
    </>
  );
}
