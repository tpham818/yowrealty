import Link from "next/link";

import {
  clearReviewAction,
  confirmFakeAction,
  verifyRealAction,
} from "@/app/admin/actions/trust";
import { ConfigNotice } from "@/components/admin/config-notice";
import { getAdminDictionary } from "@/lib/admin/locale";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import { createTrustRepository } from "@/lib/trust/repository";

export const instant = false;

const BUTTON =
  "rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-accent";
const DANGER =
  "rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-900 hover:bg-red-100";

export default async function FakeQueuePage() {
  const { locale, t } = await getAdminDictionary();

  if (!isDatabaseConfigured()) {
    return (
      <div className="space-y-6">
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t.trust.fake.title}
        </h1>
        <ConfigNotice message={t.trust.needsSetup} />
      </div>
    );
  }

  const items = await createTrustRepository(getDb()).getFakeQueue(50);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t.trust.fake.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t.trust.fake.subtitle}
        </p>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.trust.fake.empty}</p>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-xl border border-border bg-card p-4 shadow-card"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <Link
                    href={`/admin/listings/${item.id}`}
                    className="font-medium text-ink underline-offset-2 hover:underline"
                  >
                    {locale === "vi" ? item.titleVi : item.titleEn}
                  </Link>
                  <p className="text-xs text-muted-foreground">{item.slug}</p>
                  <p className="text-xs text-muted-foreground">
                    {t.trust.fake.reports}: {item.validFakeReports} ·{" "}
                    {t.trust.fake.posters}: {item.posterCount}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {item.allPostersFake ? (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-900">
                        {t.trust.fake.allFake}
                      </span>
                    ) : null}
                    {item.reviewStatus === "verified_real" ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
                        {t.trust.fake.verified}
                      </span>
                    ) : null}
                    {item.reportsLocked ? (
                      <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                        {t.trust.fake.locked}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <form action={verifyRealAction}>
                    <input type="hidden" name="id" value={item.id} />
                    <button type="submit" className={BUTTON}>
                      {t.trust.fake.verifyReal}
                    </button>
                  </form>
                  <form action={confirmFakeAction}>
                    <input type="hidden" name="id" value={item.id} />
                    <button type="submit" className={DANGER}>
                      {t.trust.fake.confirmFake}
                    </button>
                  </form>
                  <form action={clearReviewAction}>
                    <input type="hidden" name="id" value={item.id} />
                    <button type="submit" className={BUTTON}>
                      {t.trust.fake.clearReview}
                    </button>
                  </form>
                  <Link href={`/admin/listings/${item.id}`} className={BUTTON}>
                    {t.trust.fake.view}
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
