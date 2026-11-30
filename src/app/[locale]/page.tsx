import { getTranslations } from "next-intl/server";

import { resolveLocale } from "@/i18n/resolve-locale";

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);

  const t = await getTranslations({ locale, namespace: "home" });

  return (
    <div className="mx-auto flex w-full max-w-page flex-1 flex-col items-center justify-center gap-6 px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-xl space-y-3 text-center">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          {t("eyebrow")}
        </p>
        <h1 className="font-display text-title font-semibold text-ink sm:text-display">
          {t("title")}
        </h1>
        <p className="text-muted-foreground">{t("description")}</p>
      </div>
    </div>
  );
}
