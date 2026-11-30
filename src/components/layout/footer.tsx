import { cacheLife } from "next/cache";
import { getTranslations } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { LanguageSwitcher } from "./language-switcher";
import { Logo } from "./logo";

// Cache Components flags `new Date()` during prerender. The copyright year is
// intentionally build-time data, so cache it until the next deploy.
async function getCopyrightYear() {
  "use cache";
  cacheLife("max");

  return new Date().getFullYear();
}

const footerLink =
  "text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

const footerHeading =
  "text-xs font-semibold tracking-[0.14em] text-ink uppercase";

export async function Footer({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "footer" });
  const navT = await getTranslations({ locale, namespace: "nav" });
  const year = await getCopyrightYear();

  return (
    <footer className="border-t border-border bg-muted">
      <div className="mx-auto w-full max-w-page px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <Link
              href="/"
              className="inline-flex rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              <Logo variant="footer" className="h-7 lg:h-8" />
            </Link>
            <p className="max-w-xs text-sm text-muted-foreground">
              {t("tagline")}
            </p>
            {/* Social links: add accessible icon buttons here when the
                business operates those accounts. */}
          </div>

          <nav aria-label={t("explore")} className="space-y-3">
            <h2 className={footerHeading}>{t("explore")}</h2>
            <ul className="space-y-2">
              <li>
                <Link href="/buy" className={footerLink}>
                  {navT("buy")}
                </Link>
              </li>
              <li>
                <Link href="/rent" className={footerLink}>
                  {navT("rent")}
                </Link>
              </li>
              <li>
                <Link href="/contact" className={footerLink}>
                  {navT("contact")}
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label={t("legal")} className="space-y-3">
            <h2 className={footerHeading}>{t("legal")}</h2>
            <ul className="space-y-2">
              <li>
                <Link href="/privacy" className={footerLink}>
                  {t("privacy")}
                </Link>
              </li>
              <li>
                <Link href="/terms" className={footerLink}>
                  {t("terms")}
                </Link>
              </li>
            </ul>
          </nav>

          <div>
            <h2 className={cn(footerHeading, "mb-3")}>{t("contact")}</h2>
            <address className="not-italic">
              <dl className="space-y-2 text-sm">
                <div>
                  <dt className="sr-only">{t("phoneLabel")}</dt>
                  <dd>
                    <a
                      href={`tel:${t("phone").replace(/\s/g, "")}`}
                      className={footerLink}
                    >
                      {t("phone")}
                    </a>
                  </dd>
                </div>
                <div>
                  <dt className="sr-only">{t("emailLabel")}</dt>
                  <dd>
                    <a href={`mailto:${t("email")}`} className={footerLink}>
                      {t("email")}
                    </a>
                  </dd>
                </div>
                <div>
                  <dt className="sr-only">{t("addressLabel")}</dt>
                  <dd className="text-muted-foreground">{t("address")}</dd>
                </div>
                <div>
                  <dt className="sr-only">{t("hoursLabel")}</dt>
                  <dd className="text-muted-foreground">{t("hours")}</dd>
                </div>
              </dl>
            </address>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-border pt-6 text-xs text-muted-foreground md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <p>{t("copyright", { year })}</p>
            <p>{t("license")}</p>
            <p>{t("priceNote")}</p>
          </div>
          <LanguageSwitcher className="self-start md:self-auto" />
        </div>
      </div>
    </footer>
  );
}
