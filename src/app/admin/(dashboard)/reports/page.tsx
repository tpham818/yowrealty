import Link from "next/link";

import { invalidateReportAction } from "@/app/admin/actions/trust";
import { ConfigNotice } from "@/components/admin/config-notice";
import { getAdminDictionary } from "@/lib/admin/locale";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import { createTrustRepository } from "@/lib/trust/repository";

export const instant = false;

const BUTTON =
  "rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-accent";

export default async function ReportsPage() {
  const { locale, t } = await getAdminDictionary();

  if (!isDatabaseConfigured()) {
    return (
      <div className="space-y-6">
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t.trust.reports.title}
        </h1>
        <ConfigNotice message={t.trust.needsSetup} />
      </div>
    );
  }

  const items = await createTrustRepository(getDb()).getReports(100);
  const dateFormat = new Intl.DateTimeFormat(
    locale === "vi" ? "vi-VN" : "en-GB",
    { dateStyle: "medium", timeStyle: "short" },
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t.trust.reports.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t.trust.reports.subtitle}
        </p>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.trust.reports.empty}</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-card">
          <table className="w-full min-w-[52rem] text-sm">
            <thead className="border-b border-border text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3">{t.trust.reports.date}</th>
                <th className="px-4 py-3">{t.trust.reports.listing}</th>
                <th className="px-4 py-3">{t.trust.reports.category}</th>
                <th className="px-4 py-3">{t.trust.reports.reporter}</th>
                <th className="px-4 py-3">{t.trust.reports.status}</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {items.map((report) => (
                <tr
                  key={report.id}
                  className="border-b border-border last:border-0"
                >
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                    {dateFormat.format(report.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/listings/${report.listingId}`}
                      className="font-medium text-ink underline-offset-2 hover:underline"
                    >
                      {report.listingTitleVi}
                    </Link>
                    <span className="block text-xs text-muted-foreground">
                      {report.listingSlug}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {t.trust.reports.categories[
                      report.category as keyof typeof t.trust.reports.categories
                    ] ?? report.category}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {report.reporterEmail}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        report.status === "valid"
                          ? "rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900"
                          : "rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-muted-foreground"
                      }
                    >
                      {t.trust.reports.statuses[
                        report.status as keyof typeof t.trust.reports.statuses
                      ] ?? report.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {report.status === "valid" ? (
                      <form action={invalidateReportAction}>
                        <input type="hidden" name="id" value={report.id} />
                        <button type="submit" className={BUTTON}>
                          {t.trust.reports.invalidate}
                        </button>
                      </form>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
