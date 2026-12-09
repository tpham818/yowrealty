import { getTranslations } from "next-intl/server";

import { RemoteImage } from "@/components/media/remote-image";
import type { Locale } from "@/i18n/routing";
import { PAGE_HERO_MEDIA } from "@/lib/data/page-hero-media";

export async function BlogHero({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "blog.hero" });

  return (
    <section className="relative isolate flex min-h-[240px] items-center overflow-hidden bg-brand lg:min-h-[280px]">
      <RemoteImage
        src={PAGE_HERO_MEDIA.blog}
        alt={t("imageAlt")}
        fill
        priority
        quality={55}
        fetchPriority="high"
        sizes="100vw"
      />

      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-black/15"
      />

      <div className="relative z-10 mx-auto w-full max-w-page px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="max-w-2xl space-y-4 text-brand-foreground">
          <h1 className="font-display text-4xl font-semibold text-balance sm:text-display">
            {t("title")}
          </h1>
          <p className="max-w-xl text-base text-brand-foreground/90 sm:text-lg">
            {t("subtitle")}
          </p>
          <span
            aria-hidden="true"
            className="block h-1 w-16 rounded-full bg-highlight"
          />
        </div>
      </div>
    </section>
  );
}
