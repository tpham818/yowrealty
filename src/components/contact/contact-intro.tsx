import { ClockIcon, MailIcon, MapPinIcon, PhoneIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";

import type { Locale } from "@/i18n/routing";

const detailLink =
  "inline-flex min-h-11 items-center rounded-sm underline-offset-4 transition-colors hover:text-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

export async function ContactIntro({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "contact" });
  const footerT = await getTranslations({ locale, namespace: "footer" });

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <p className="text-xs font-semibold tracking-[0.16em] text-muted-foreground uppercase">
          {t("eyebrow")}
        </p>
        <h1 className="font-display text-title font-semibold text-ink sm:text-4xl">
          {t("title")}
        </h1>
        <p className="max-w-prose leading-relaxed text-muted-foreground">
          {t("description")}
        </p>
      </header>

      <section aria-labelledby="contact-details-heading" className="space-y-4">
        <h2
          id="contact-details-heading"
          className="text-xs font-semibold tracking-[0.14em] text-ink uppercase"
        >
          {t("detailsTitle")}
        </h2>

        <dl className="space-y-4 text-sm">
          <div className="flex items-start gap-3">
            <PhoneIcon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            />
            <div>
              <dt className="text-muted-foreground">{footerT("phoneLabel")}</dt>
              <dd className="mt-0.5">
                <a
                  href={`tel:${footerT("phone").replace(/\s/g, "")}`}
                  className={detailLink}
                >
                  {footerT("phone")}
                </a>
              </dd>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <MailIcon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            />
            <div>
              <dt className="text-muted-foreground">{footerT("emailLabel")}</dt>
              <dd className="mt-0.5">
                <a href={`mailto:${footerT("email")}`} className={detailLink}>
                  {footerT("email")}
                </a>
              </dd>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <MapPinIcon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            />
            <div>
              <dt className="text-muted-foreground">
                {footerT("addressLabel")}
              </dt>
              <dd className="mt-0.5">{footerT("address")}</dd>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <ClockIcon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            />
            <div>
              <dt className="text-muted-foreground">{footerT("hoursLabel")}</dt>
              <dd className="mt-0.5">{footerT("hours")}</dd>
            </div>
          </div>
        </dl>
      </section>

      <p className="max-w-prose rounded-xl border border-border bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
        {t("responseNote")}
      </p>
    </div>
  );
}
