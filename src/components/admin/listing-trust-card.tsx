import {
  clearReviewAction,
  clearSuppressionAction,
  confirmFakeAction,
  confirmUnavailableAction,
  setExpectedDaysAction,
  verifyRealAction,
} from "@/app/admin/actions/trust";
import type { AdminMessages } from "@/lib/admin/messages";
import type { TrustSnapshot } from "@/lib/trust/repository";

const BUTTON =
  "rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-accent";
const DANGER =
  "rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-900 hover:bg-red-100";

/** Admin editor trust overrides and moderation actions (YOW-0025). */
export function AdminListingTrustCard({
  snapshot,
  t,
}: {
  snapshot: TrustSnapshot;
  t: AdminMessages;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-6">
      <h2 className="font-display text-lg font-semibold text-ink">
        {t.trust.title}
      </h2>

      <dl className="mt-3 space-y-1 text-xs text-muted-foreground">
        <div className="flex justify-between gap-3">
          <dt>{t.trust.availability.score}</dt>
          <dd className="font-mono text-ink">
            {snapshot.availabilityScore.toFixed(3)}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>{t.trust.availability.expected}</dt>
          <dd className="font-mono text-ink">
            {snapshot.expectedListedDays ?? "—"}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>{t.trust.fake.reports}</dt>
          <dd className="font-mono text-ink">{snapshot.validFakeReports}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>{t.trust.availability.warnings}</dt>
          <dd className="font-mono text-ink">
            {snapshot.validUnavailableReports}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>{t.trust.posters.status}</dt>
          <dd className="font-mono text-ink">{snapshot.reviewStatus}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>{t.trust.suppressions.until}</dt>
          <dd className="font-mono text-ink">
            {snapshot.suppressedUntil
              ? snapshot.suppressedUntil.toISOString().slice(0, 10)
              : "—"}
          </dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap gap-2">
        <form action={verifyRealAction}>
          <input type="hidden" name="id" value={snapshot.id} />
          <button type="submit" className={BUTTON}>
            {t.trust.fake.verifyReal}
          </button>
        </form>
        <form action={confirmFakeAction}>
          <input type="hidden" name="id" value={snapshot.id} />
          <button type="submit" className={DANGER}>
            {t.trust.fake.confirmFake}
          </button>
        </form>
        <form action={clearReviewAction}>
          <input type="hidden" name="id" value={snapshot.id} />
          <button type="submit" className={BUTTON}>
            {t.trust.fake.clearReview}
          </button>
        </form>
        <form action={confirmUnavailableAction}>
          <input type="hidden" name="id" value={snapshot.id} />
          <button type="submit" className={BUTTON}>
            {t.trust.availability.confirmUnavailable}
          </button>
        </form>
        {snapshot.suppressedUntil ? (
          <form action={clearSuppressionAction}>
            <input type="hidden" name="id" value={snapshot.id} />
            <button type="submit" className={BUTTON}>
              {t.trust.suppressions.clear}
            </button>
          </form>
        ) : null}
        <form
          action={setExpectedDaysAction}
          className="flex items-center gap-1"
        >
          <input type="hidden" name="id" value={snapshot.id} />
          <input
            type="number"
            name="expectedDays"
            min={1}
            max={3650}
            defaultValue={snapshot.expectedListedOverrideDays ?? ""}
            placeholder={t.trust.availability.overrideDays}
            className="h-8 w-20 rounded-md border border-border bg-background px-2 text-xs"
          />
          <button type="submit" className={BUTTON}>
            {t.trust.availability.saveOverride}
          </button>
        </form>
      </div>
    </section>
  );
}
