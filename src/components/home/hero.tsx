import { getTranslations } from "next-intl/server";

import { RemoteImage } from "@/components/media/remote-image";
import type { Locale } from "@/i18n/routing";
import { HOME_MEDIA } from "@/lib/data/home-media";

import { HeroSearch } from "./hero-search";

export async function HomeHero({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "home.hero" });

  return (
    <section className="relative isolate flex min-h-[240px] items-center overflow-hidden bg-brand lg:min-h-[280px]">
      <RemoteImage
        src={HOME_MEDIA.hero}
        alt={t("imageAlt")}
        fill
        priority
        quality={55}
        fetchPriority="high"
        decoding="sync"
        sizes="100vw"
      />

      {/* Darken the copy column on desktop, and the whole image on narrow
          screens where the text spans the full width. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/60 to-black/35 sm:bg-gradient-to-r sm:from-black/75 sm:via-black/45 sm:to-transparent"
      />

      <div className="relative z-10 mx-auto w-full max-w-page px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        <div className="max-w-2xl space-y-6 text-brand-foreground">
          <div className="space-y-3">
            <h1 className="font-display text-4xl font-semibold text-balance sm:text-display">
              {t("title")}
            </h1>
            <p className="max-w-xl text-base text-brand-foreground/90 sm:text-lg">
              {t("subtitle")}
            </p>
          </div>

          <HeroSearch />
        </div>
      </div>
    </section>
  );
}
