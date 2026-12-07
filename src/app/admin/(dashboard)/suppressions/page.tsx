import Link from "next/link";

import {
  clearSuppressionAction,
  extendSuppressionAction,
} from "@/app/admin/actions/trust";
import { ConfigNotice } from "@/components/admin/config-notice";
import { getAdminDictionary } from "@/lib/admin/locale";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import { createTrustRepository } from "@/lib/trust/repository";

export const instant = false;

const BUTTON =
  "rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-accent";

export default async function SuppressionsPage() {
  const { locale, t } = await getAdminDictionary();

  if (!isDatabaseConfigured()) {
    return (
      <div className="space-y-6">
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t.trust.suppressions.title}
        </h1>
        <ConfigNotice message={t.trust.needsSetup} />
      </div>
    );
  }

  const items = await createTrustRepository(getDb()).getSuppressions(100);
  const dateFormat = new Intl.DateTimeFormat(
    locale === "vi" ? "vi-VN" : "en-GB",
    { dateStyle: "medium" },
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t.trust.suppressions.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t.trust.suppressions.subtitle}
        </p>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t.trust.suppressions.empty}
        </p>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-xl border border-border bg-card p-4 shadow-card"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    href={`/admin/listings/${item.id}`}
                    className="font-medium text-ink underline-offset-2 hover:underline"
                  >
                    {item.titleVi}
                  </Link>
                  <p className="text-xs text-muted-foreground">{item.slug}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t.trust.suppressions.reason}:{" "}
                    {item.suppressedReason ?? "—"} ·{" "}
                    {t.trust.suppressions.until}:{" "}
                    {item.suppressedUntil
                      ? dateFormat.format(item.suppressedUntil)
                      : "—"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t.trust.suppressions.lastPost}:{" "}
                    {item.lastPostedAt
                      ? dateFormat.format(item.lastPostedAt)
                      : "—"}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <form action={extendSuppressionAction}>
                    <input type="hidden" name="id" value={item.id} />
                    <input type="hidden" name="days" value="30" />
                    <button type="submit" className={BUTTON}>
                      {t.trust.suppressions.extend}
                    </button>
                  </form>
                  <form action={clearSuppressionAction}>
                    <input type="hidden" name="id" value={item.id} />
                    <button type="submit" className={BUTTON}>
                      {t.trust.suppressions.clear}
                    </button>
                  </form>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
