import { getTranslations } from "next-intl/server";

import type { Locale } from "@/i18n/routing";

/**
 * Landlord/agency trust band.
 *
 * SAMPLE DATA — every figure below comes from the `home.stats` message catalog
 * and must be replaced with verified numbers before launch (see the
 * `_sampleDataNote` key). Advertising unverifiable figures carries legal risk.
 */
export async function HomeStats({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "home.stats" });

  const items = [
    { key: "sold", value: t("items.sold.value"), label: t("items.sold.label") },
    {
      key: "active",
      value: t("items.active.value"),
      label: t("items.active.label"),
    },
    { key: "days", value: t("items.days.value"), label: t("items.days.label") },
    {
      key: "rating",
      value: t("items.rating.value"),
      label: t("items.rating.label"),
    },
  ];

  return (
    <section
      aria-label={t("label")}
      className="border-y border-border bg-muted/60"
    >
      <dl className="mx-auto grid w-full max-w-page grid-cols-2 gap-x-6 gap-y-10 px-4 py-12 sm:px-6 lg:grid-cols-4 lg:px-8">
        {items.map((item) => (
          <div key={item.key} className="flex flex-col">
            <dt className="order-2 mt-2 text-sm text-muted-foreground">
              {item.label}
            </dt>
            <dd className="order-1 font-display text-3xl font-semibold tracking-tight text-ink tabular-nums sm:text-4xl">
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
