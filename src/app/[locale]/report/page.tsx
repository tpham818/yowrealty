import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { ReportForm } from "@/components/reports/report-form";
import { ReportLinkForm } from "@/components/reports/report-link-form";
import { resolveLocale } from "@/i18n/resolve-locale";
import { isDatabaseConfigured } from "@/lib/db/client";
import { getDb } from "@/lib/db/client";
import { getListingBySlug } from "@/lib/listings/repository";
import { getReporterSession } from "@/lib/reports/auth";
import { reporterReportsForListing } from "@/lib/reports/repository";

export const instant = false;

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function ReportListingPage({
  params,
  searchParams,
}: PageProps<"/[locale]/report">) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);
  const query = await searchParams;
  const listingSlug =
    typeof query.listing === "string" ? query.listing : undefined;
  const [t, session] = await Promise.all([
    getTranslations({ locale, namespace: "reports" }),
    getReporterSession(),
  ]);

  if (!listingSlug) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-border bg-card p-5 shadow-card sm:p-6">
          <h1 className="font-display text-2xl font-semibold text-ink">
            {t("title")}
          </h1>
          <p role="alert" className="mt-3 text-sm text-red-700">
            {t("linkInvalid")}
          </p>
          <Link
            href={`/${locale}`}
            className="mt-4 inline-block text-sm font-medium text-ink underline-offset-4 hover:underline"
          >
            {t("backToListing")}
          </Link>
        </div>
      </div>
    );
  }

  const listing = await getListingBySlug(listingSlug);
  if (!listing) notFound();
  const reportedCategories =
    session && isDatabaseConfigured()
      ? await reporterReportsForListing(getDb(), listing.id, session.reporterId)
      : [];
  const backHref = `/${locale}/homes/${listing.slug}`;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-border bg-card p-5 shadow-card sm:p-6">
        {session ? (
          <div className="space-y-5">
            <div>
              <h1 className="font-display text-2xl font-semibold text-ink">
                {t("title")}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {listing.title[locale]}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                {t("form.signedInAs", { email: session.email })}
              </p>
            </div>

            <ReportForm
              listingId={listing.id}
              locale={locale}
              reportedCategories={reportedCategories}
            />

            <Link
              href={backHref}
              className="inline-block text-sm font-medium text-ink underline-offset-4 hover:underline"
            >
              {t("backToListing")}
            </Link>
          </div>
        ) : (
          <ReportLinkForm
            locale={locale}
            next={`/${locale}/report?listing=${encodeURIComponent(listing.slug)}`}
            backHref={backHref}
          />
        )}
      </div>
    </div>
  );
}
