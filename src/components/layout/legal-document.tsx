import { getTranslations } from "next-intl/server";

import type { Locale } from "@/i18n/routing";

export type LegalDocumentKind = "privacy" | "terms";

export type LegalSectionKey =
  | "collect"
  | "use"
  | "sharing"
  | "analytics"
  | "rights"
  | "contact"
  | "listings"
  | "noAdvice"
  | "ip"
  | "liability";

export interface LegalDocumentProps {
  locale: Locale;
  kind: LegalDocumentKind;
  sections: readonly LegalSectionKey[];
}

/**
 * Shared legal placeholder layout. Real legal copy is out of scope for launch;
 * the banner makes the review status obvious to staff and visitors.
 */
export async function LegalDocument({
  locale,
  kind,
  sections,
}: LegalDocumentProps) {
  const t = await getTranslations({ locale, namespace: `legal.${kind}` });
  const shared = await getTranslations({ locale, namespace: "legal" });

  return (
    <article className="mx-auto w-full max-w-page px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="max-w-3xl space-y-8">
        <header className="space-y-3">
          <p className="text-xs font-semibold tracking-[0.16em] text-muted-foreground uppercase">
            {shared("label")}
          </p>
          <h1 className="font-display text-title font-semibold text-ink sm:text-4xl">
            {t("title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {shared("lastUpdated")}
          </p>
          <p className="rounded-xl border border-border bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
            {shared("placeholderNote")}
          </p>
        </header>

        <p className="leading-relaxed text-muted-foreground">{t("intro")}</p>

        <div className="space-y-6">
          {sections.map((section) => (
            <section key={section} className="space-y-2">
              <h2 className="font-display text-xl font-semibold text-ink">
                {t(`sections.${section}.title`)}
              </h2>
              <p className="leading-relaxed text-muted-foreground">
                {t(`sections.${section}.body`)}
              </p>
            </section>
          ))}
        </div>
      </div>
    </article>
  );
}
