import Link from "next/link";

import { AuditList } from "@/components/admin/audit-list";
import { ConfigNotice } from "@/components/admin/config-notice";
import { Button } from "@/components/ui/button";
import { getAdminDictionary } from "@/lib/admin/locale";
import {
  getAdminRepository,
  isAdminDatabaseReady,
} from "@/lib/admin/repository";
import type { AdminCounts } from "@/lib/admin/types";
import { getDb } from "@/lib/db/client";
import { createTrustRepository } from "@/lib/trust/repository";
import { cn } from "@/lib/utils";

export const instant = false;

export default async function AdminDashboardPage() {
  const { locale, t } = await getAdminDictionary();

  if (!isAdminDatabaseReady()) {
    return (
      <div className="space-y-6">
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t.dashboard.title}
        </h1>
        <ConfigNotice message={t.common.databaseMissing} />
      </div>
    );
  }

  const repository = getAdminRepository();
  const [counts, recent, trustCounts] = await Promise.all([
    repository.counts(),
    repository.recentAudit(10),
    createTrustRepository(getDb()).getCounts(),
  ]);

  const cards: Array<{
    key: keyof AdminCounts;
    label: string;
    value: number;
    href: string;
    accent?: boolean;
  }> = [
    {
      key: "draft",
      label: t.dashboard.counts.draft,
      value: counts.draft,
      href: "/admin/listings?status=draft",
    },
    {
      key: "published",
      label: t.dashboard.counts.published,
      value: counts.published,
      href: "/admin/listings?status=published",
    },
    {
      key: "archived",
      label: t.dashboard.counts.archived,
      value: counts.archived,
      href: "/admin/listings?status=archived",
    },
    {
      key: "total",
      label: t.dashboard.counts.total,
      value: counts.total,
      href: "/admin/listings",
      accent: true,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">
            {t.dashboard.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.dashboard.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/admin/listings/new">{t.dashboard.newListing}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/listings">{t.dashboard.manageListings}</Link>
          </Button>
        </div>
      </div>

      <section aria-label={t.dashboard.title}>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((card) => (
            <Link
              key={card.key}
              href={card.href}
              className={cn(
                "rounded-xl border border-border bg-card p-4 shadow-card transition-colors hover:border-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none",
                card.accent && "bg-brand text-brand-foreground",
              )}
            >
              <dt
                className={cn(
                  "text-sm",
                  card.accent
                    ? "text-brand-foreground/80"
                    : "text-muted-foreground",
                )}
              >
                {card.label}
              </dt>
              <dd className="mt-1 font-display text-3xl font-semibold tabular-nums">
                {card.value}
              </dd>
            </Link>
          ))}
        </dl>
      </section>

      <section aria-label={t.trust.title}>
        <h2 className="mb-3 font-display text-lg font-semibold text-ink">
          {t.trust.title}
        </h2>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {[
            {
              label: t.trust.counts.stale,
              value: trustCounts.stale,
              href: "/admin/queues/availability",
            },
            {
              label: t.trust.counts.fakeQueue,
              value: trustCounts.fakeQueue,
              href: "/admin/queues/fake",
            },
            {
              label: t.trust.counts.reports,
              value: trustCounts.reports,
              href: "/admin/reports",
            },
            {
              label: t.trust.counts.suppressed,
              value: trustCounts.suppressed,
              href: "/admin/suppressions",
            },
            {
              label: t.trust.counts.duplicates,
              value: trustCounts.duplicates,
              href: "/admin/queues/duplicates",
            },
            {
              label: t.trust.counts.fakePosters,
              value: trustCounts.fakePosters,
              href: "/admin/posters",
            },
          ].map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className="rounded-xl border border-border bg-card p-4 shadow-card transition-colors hover:border-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              <dt className="text-sm text-muted-foreground">{card.label}</dt>
              <dd className="mt-1 font-display text-2xl font-semibold tabular-nums">
                {card.value}
              </dd>
            </Link>
          ))}
        </dl>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-ink">
            {t.dashboard.recentEdits}
          </h2>
          <p className="text-xs text-muted-foreground">{t.audit.description}</p>
        </div>

        <div className="mt-3">
          <AuditList entries={recent} locale={locale} t={t} />
        </div>
      </section>
    </div>
  );
}
