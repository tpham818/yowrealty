import Link from "next/link";

import type { AdminLocale, AdminMessages } from "@/lib/admin/messages";
import type { AdminAuditEntry } from "@/lib/admin/types";

function formatTimestamp(iso: string, locale: AdminLocale): string {
  return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function actionLabel(action: string, t: AdminMessages): string {
  const labels: Record<string, string> = t.audit.actionLabels;

  return labels[action] ?? action;
}

function changedFields(changes: Record<string, unknown>): string[] {
  return Object.keys(changes).slice(0, 6);
}

export function AuditList({
  entries,
  locale,
  t,
  compact = false,
}: {
  entries: AdminAuditEntry[];
  locale: AdminLocale;
  t: AdminMessages;
  compact?: boolean;
}) {
  if (entries.length === 0) {
    return <p className="text-sm text-muted-foreground">{t.audit.empty}</p>;
  }

  return (
    <ul className={compact ? "space-y-2" : "divide-y divide-border"}>
      {entries.map((entry) => {
        const fields = changedFields(entry.changes);
        const title =
          locale === "vi"
            ? (entry.listingTitleVi ?? entry.listingSlug)
            : (entry.listingTitleEn ?? entry.listingSlug);

        return (
          <li
            key={entry.id}
            className={
              compact
                ? "flex flex-wrap items-baseline gap-x-2 text-sm"
                : "flex flex-wrap items-baseline gap-x-2 py-2.5 text-sm"
            }
          >
            <span className="font-medium text-ink">
              {actionLabel(entry.action, t)}
            </span>

            {entry.listingId ? (
              <Link
                href={`/admin/listings/${entry.listingId}`}
                className="truncate text-brand underline-offset-4 hover:underline"
              >
                {title || entry.listingId}
              </Link>
            ) : (
              <span className="text-muted-foreground">
                {t.dashboard.noActivity}
              </span>
            )}

            {fields.length > 0 ? (
              <span className="text-xs text-muted-foreground">
                {fields.join(", ")}
              </span>
            ) : null}

            <time
              dateTime={entry.createdAt}
              className="ml-auto text-xs whitespace-nowrap text-muted-foreground tabular-nums"
            >
              {formatTimestamp(entry.createdAt, locale)}
            </time>
          </li>
        );
      })}
    </ul>
  );
}
