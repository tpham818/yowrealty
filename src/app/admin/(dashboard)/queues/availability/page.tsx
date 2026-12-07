import Link from "next/link";

import {
  confirmAvailableAction,
  confirmUnavailableAction,
  setExpectedDaysAction,
} from "@/app/admin/actions/trust";
import { ConfigNotice } from "@/components/admin/config-notice";
import { getAdminDictionary } from "@/lib/admin/locale";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import { createTrustRepository } from "@/lib/trust/repository";
import { cn } from "@/lib/utils";

export const instant = false;

const BUTTON =
  "rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-accent";

export default async function AvailabilityQueuePage() {
  const { locale, t } = await getAdminDictionary();

  if (!isDatabaseConfigured()) {
    return (
      <div className="space-y-6">
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t.trust.availability.title}
        </h1>
        <ConfigNotice message={t.trust.needsSetup} />
      </div>
    );
  }

  const items = await createTrustRepository(getDb()).getAvailabilityQueue(50);
  const dateFormat = new Intl.DateTimeFormat(
    locale === "vi" ? "vi-VN" : "en-GB",
    { dateStyle: "medium" },
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t.trust.availability.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t.trust.availability.subtitle}
        </p>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t.trust.availability.empty}
        </p>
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
                  <p className="text-xs text-muted-foreground">
                    {item.slug} · {item.districtId} · {item.kind}
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      {t.trust.availability.lastPost}:{" "}
                      {item.lastPostedAt
                        ? dateFormat.format(item.lastPostedAt)
                        : "—"}
                    </span>
                    <span>
                      {t.trust.availability.expected}:{" "}
                      {item.expectedListedDays ?? "—"}
                    </span>
                    <span>
                      {t.trust.availability.ratio}:{" "}
                      <strong className="text-ink">
                        {item.ratio.toFixed(2)}
                      </strong>
                    </span>
                    <span>
                      {t.trust.availability.score}:{" "}
                      {item.availabilityScore.toFixed(2)}
                    </span>
                    {item.validUnavailableReports > 0 ? (
                      <span className="text-orange-700">
                        {t.trust.availability.warnings}:{" "}
                        {item.validUnavailableReports}
                      </span>
                    ) : null}
                    <span
                      className={cn(
                        "font-semibold",
                        item.fakenessLevel === "green"
                          ? "text-emerald-700"
                          : item.fakenessLevel === "red"
                            ? "text-red-700"
                            : "text-amber-700",
                      )}
                    >
                      {item.fakenessLevel}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <form action={confirmUnavailableAction}>
                    <input type="hidden" name="id" value={item.id} />
                    <button type="submit" className={BUTTON}>
                      {t.trust.availability.confirmUnavailable}
                    </button>
                  </form>
                  <form
                    action={confirmAvailableAction}
                    className="flex items-center gap-1"
                  >
                    <input type="hidden" name="id" value={item.id} />
                    <input
                      type="number"
                      name="overrideDays"
                      min={1}
                      max={3650}
                      step={1}
                      placeholder={t.trust.availability.overrideDays}
                      className="h-8 w-20 rounded-md border border-border bg-background px-2 text-xs"
                    />
                    <button type="submit" className={BUTTON}>
                      {t.trust.availability.confirmAvailable}
                    </button>
                  </form>
                  <form
                    action={setExpectedDaysAction}
                    className="flex items-center gap-1"
                  >
                    <input type="hidden" name="id" value={item.id} />
                    <input
                      type="number"
                      name="expectedDays"
                      min={1}
                      max={3650}
                      step={1}
                      className="h-8 w-16 rounded-md border border-border bg-background px-2 text-xs"
                    />
                    <button type="submit" className={BUTTON}>
                      {t.trust.availability.saveOverride}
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
