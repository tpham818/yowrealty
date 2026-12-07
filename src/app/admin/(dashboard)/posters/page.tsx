import { markPosterAction } from "@/app/admin/actions/trust";
import { ConfigNotice } from "@/components/admin/config-notice";
import { getAdminDictionary } from "@/lib/admin/locale";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import { createTrustRepository } from "@/lib/trust/repository";

export const instant = false;

const BUTTON =
  "rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-accent";

export default async function PostersPage() {
  const { t } = await getAdminDictionary();

  if (!isDatabaseConfigured()) {
    return (
      <div className="space-y-6">
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t.trust.posters.title}
        </h1>
        <ConfigNotice message={t.trust.needsSetup} />
      </div>
    );
  }

  const items = await createTrustRepository(getDb()).getPosters(100);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t.trust.posters.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t.trust.posters.subtitle}
        </p>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.trust.posters.empty}</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-card">
          <table className="w-full min-w-[42rem] text-sm">
            <thead className="border-b border-border text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3">{t.trust.posters.name}</th>
                <th className="px-4 py-3">{t.trust.posters.source}</th>
                <th className="px-4 py-3">{t.trust.posters.posts}</th>
                <th className="px-4 py-3">{t.trust.posters.listings}</th>
                <th className="px-4 py-3">{t.trust.posters.status}</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {items.map((poster) => (
                <tr
                  key={poster.id}
                  className="border-b border-border last:border-0"
                >
                  <td className="px-4 py-3 text-ink">
                    {poster.profileUrl ? (
                      <a
                        href={poster.profileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="underline-offset-2 hover:underline"
                      >
                        {poster.displayName}
                      </a>
                    ) : (
                      poster.displayName
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {poster.source}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{poster.postCount}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {poster.listingCount}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        poster.isFake
                          ? "rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-900"
                          : "rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-900"
                      }
                    >
                      {poster.isFake
                        ? t.trust.posters.fake
                        : t.trust.posters.real}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <form action={markPosterAction}>
                      <input type="hidden" name="id" value={poster.id} />
                      <input
                        type="hidden"
                        name="fake"
                        value={poster.isFake ? "false" : "true"}
                      />
                      <button type="submit" className={BUTTON}>
                        {poster.isFake
                          ? t.trust.posters.real
                          : t.trust.posters.fake}
                      </button>
                    </form>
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
