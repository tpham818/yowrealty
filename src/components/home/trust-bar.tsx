import {
  HandshakeIcon,
  HouseIcon,
  ScaleIcon,
  TrendingUpIcon,
} from "lucide-react";
import { getTranslations } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

/**
 * Buyer/renter trust band shown below the home hero.
 *
 * The four promises live in the `home.trust` message catalog so they stay in
 * sync across locales and can change with the business.
 */
export async function HomeTrustBar({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "home.trust" });

  const items = [
    { key: "invest", Icon: HouseIcon },
    { key: "legal", Icon: ScaleIcon },
    { key: "service", Icon: HandshakeIcon },
    { key: "insights", Icon: TrendingUpIcon },
  ] as const;

  return (
    <section aria-label={t("label")} className="border-y border-border bg-card">
      <ul className="mx-auto grid w-full max-w-page grid-cols-1 gap-6 px-4 py-8 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:gap-0 lg:px-8 lg:py-10">
        {items.map(({ key, Icon }, index) => (
          <li
            key={key}
            className={cn(
              "flex items-center gap-3.5",
              index > 0 && "lg:border-l lg:border-border lg:pl-8",
            )}
          >
            <Icon
              aria-hidden="true"
              strokeWidth={1.5}
              className="size-8 shrink-0 text-ink"
            />
            <span className="text-sm leading-snug font-medium text-ink">
              {t(`items.${key}`)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
