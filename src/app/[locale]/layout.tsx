import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";

import "../globals.css";

import { ConditionalFooter } from "@/components/layout/conditional-footer";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { SearchParamsProvider } from "@/components/providers/search-params-provider";
import { resolveLocale } from "@/i18n/resolve-locale";
import { routing } from "@/i18n/routing";
import { shouldLoadAnalytics } from "@/lib/analytics/enabled";
import { metadataBase, SITE_NAME } from "@/lib/seo/metadata";

// Test string for font review:
// Đà Nẵng — căn hộ view biển, giá 4,2 tỷ
// A future brand face can replace these with next/font/local once its woff2
// files are verified against the same string.
const display = Playfair_Display({
  subsets: ["latin", "vietnamese"],
  variable: "--font-playfair",
  display: "swap",
  fallback: ["Georgia", "Times New Roman", "serif"],
});

const body = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
  display: "swap",
  fallback: [
    "system-ui",
    "Segoe UI",
    "Roboto",
    "Helvetica Neue",
    "Arial",
    "sans-serif",
  ],
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);

  const t = await getTranslations({ locale, namespace: "seo" });

  return {
    metadataBase,
    applicationName: SITE_NAME,
    title: {
      default: t("title"),
      template: `%s | ${t("siteName")}`,
    },
    description: t("description"),
    alternates: {
      languages: {
        vi: "/vi",
        en: "/en",
        "x-default": "/vi",
      },
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);
  const t = await getTranslations({ locale, namespace: "nav" });

  return (
    <html
      lang={locale}
      className={`${display.variable} ${body.variable} h-full`}
    >
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <NextIntlClientProvider>
          <SearchParamsProvider>
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-foreground focus:shadow-card focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-none"
            >
              {t("skipToContent")}
            </a>

            <Header />

            <main
              id="main-content"
              tabIndex={-1}
              className="flex flex-1 flex-col outline-none"
            >
              {children}
            </main>

            <ConditionalFooter>
              <Footer locale={locale} />
            </ConditionalFooter>
          </SearchParamsProvider>
        </NextIntlClientProvider>

        {shouldLoadAnalytics() ? (
          <>
            <Analytics />
            <SpeedInsights />
          </>
        ) : null}
      </body>
    </html>
  );
}
