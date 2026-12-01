import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";

import "../globals.css";

import { getAdminLocale } from "@/lib/admin/locale";

/**
 * Root layout for `/admin` (YOW-0015).
 *
 * The dashboard deliberately does not live under `/[locale]`: its URL is
 * stable, it is excluded from the public shell and sitemap, and it carries
 * `noindex` + `no-store` headers. It is still bilingual through the
 * `yow_admin_locale` cookie.
 */

export const metadata: Metadata = {
  title: {
    default: "YOW Admin",
    template: "%s | YOW Admin",
  },
  robots: { index: false, follow: false, noarchive: true, nosnippet: true },
};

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

export default async function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getAdminLocale();

  return (
    <html
      lang={locale}
      className={`${display.variable} ${body.variable} h-full`}
    >
      <body className="min-h-full bg-background text-foreground">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-foreground focus:shadow-card focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-none"
        >
          {locale === "vi" ? "Bỏ qua và tới nội dung" : "Skip to main content"}
        </a>
        {children}
      </body>
    </html>
  );
}
