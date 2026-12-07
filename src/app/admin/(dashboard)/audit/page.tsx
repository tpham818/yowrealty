import { ConfigNotice } from "@/components/admin/config-notice";
import { getAdminDictionary } from "@/lib/admin/locale";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import { createTrustRepository } from "@/lib/trust/repository";

export const instant = false;

export default async function ModerationAuditPage() {
  const { locale, t } = await getAdminDictionary();

  if (!isDatabaseConfigured()) {
    return (
      <div className="space-y-6">
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t.trust.audit.title}
        </h1>
        <ConfigNotice message={t.trust.needsSetup} />
      </div>
    );
  }

  const items = await createTrustRepository(getDb()).getModerationActions(100);
  const dateFormat = new Intl.DateTimeFormat(
    locale === "vi" ? "vi-VN" : "en-GB",
    { dateStyle: "medium", timeStyle: "short" },
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t.trust.audit.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t.trust.audit.subtitle}
        </p>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.trust.audit.empty}</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-card">
          <table className="w-full min-w-[44rem] text-sm">
            <thead className="border-b border-border text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3">{t.trust.audit.when}</th>
                <th className="px-4 py-3">{t.trust.audit.action}</th>
                <th className="px-4 py-3">{t.trust.audit.target}</th>
                <th className="px-4 py-3">{t.trust.audit.details}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-border align-top last:border-0"
                >
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                    {dateFormat.format(item.createdAt)}
                  </td>
                  <td className="px-4 py-3 font-medium text-ink">
                    {item.action}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    <span className="block">{item.targetType}</span>
                    <span className="block font-mono text-[11px] break-all">
                      {item.targetId}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    <code className="block max-w-[28rem] overflow-x-auto text-[11px]">
                      {JSON.stringify(item.metadata)}
                    </code>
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
