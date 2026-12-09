import type { Metadata } from "next";
import { getMessages, getTranslations } from "next-intl/server";

import { FaqExplorer } from "@/components/faq/faq-explorer";
import { RemoteImage } from "@/components/media/remote-image";
import { resolveLocale } from "@/i18n/resolve-locale";
import { PAGE_HERO_MEDIA } from "@/lib/data/page-hero-media";
import { buildFaqTopics } from "@/lib/faq/topics";
import { buildMetadata } from "@/lib/seo/metadata";
import { serializeJsonLd } from "@/lib/seo/listing-json-ld";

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
          text: question.answer,
        },
      })),
    ),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqStructuredData) }}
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
          <div className="max-w-2xl space-y-4 text-brand-foreground">
            <p className="text-xs font-semibold tracking-[0.16em] uppercase opacity-80">
              {faq.eyebrow}
            </p>
            <h1 className="font-display text-4xl font-semibold text-balance sm:text-display">
              {faq.title}
            </h1>
            <p className="max-w-xl text-base text-brand-foreground/85 sm:text-lg">
              {faq.subtitle}
            </p>
            <span
              aria-hidden="true"
              className="block h-1 w-16 rounded-full bg-highlight"
            />
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-page px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <FaqExplorer />
      </div>
    </>
  );
}
