import { ArrowRightIcon, CheckIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { RemoteImage } from "@/components/media/remote-image";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { IMAGES } from "@/lib/data/images";

export async function HomeContactCta({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "home.contactCta" });

  const bullets = [t("bulletLocal"), t("bulletVerified"), t("bulletBilingual")];

  return (
    <section className="bg-background pb-16 lg:pb-20">
      <div className="mx-auto w-full max-w-page px-4 sm:px-6 lg:px-8">
        <div className="grid overflow-hidden rounded-2xl border border-border bg-card lg:grid-cols-2">
          <div className="relative min-h-[260px] sm:min-h-[340px] lg:min-h-[420px]">
            <RemoteImage
              src={IMAGES.villaPool.url}
              alt={IMAGES.villaPool.alt[locale]}
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
            />
          </div>

          <div className="flex flex-col justify-center gap-6 p-6 sm:p-8 lg:p-12">
            <div className="space-y-3">
              <h2 className="font-display text-title font-semibold text-ink sm:text-3xl">
                {t("title")}
              </h2>
              <p className="text-muted-foreground">{t("description")}</p>
            </div>

            <ul className="space-y-2">
              {bullets.map((bullet) => (
                <li key={bullet} className="flex items-start gap-2 text-sm">
                  <CheckIcon
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-highlight"
                  />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>

            <div>
              <Button asChild size="lg">
                <Link href="/contact">
                  {t("button")}
                  <ArrowRightIcon aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
