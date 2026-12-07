import { getAdminDictionary } from "@/lib/admin/locale";
import { TRUST_DEFAULTS } from "@/lib/trust/config";

export const instant = false;

export default async function TrustSettingsPage() {
  const { t } = await getAdminDictionary();

  const rows: Array<[string, string]> = [
    [t.trust.settings.suppressionDays, String(TRUST_DEFAULTS.suppressionDays)],
    [t.trust.settings.lowSeason, String(TRUST_DEFAULTS.lowSeasonMultiplier)],
    [
      t.trust.settings.multiplierCap,
      `${TRUST_DEFAULTS.listingMultiplierMin}–${TRUST_DEFAULTS.listingMultiplierMax}×`,
    ],
    [t.trust.settings.floor, String(TRUST_DEFAULTS.availabilityFloor)],
    [
      t.trust.settings.completedSpell,
      String(TRUST_DEFAULTS.completedSpellDays),
    ],
    [
      t.trust.settings.districtFallback,
      String(TRUST_DEFAULTS.districtMedianFallbackDays),
    ],
    [
      t.trust.settings.fakeThresholds,
      `${TRUST_DEFAULTS.fakeReportOrange}–${TRUST_DEFAULTS.fakeReportDarkOrange - 1} / ${TRUST_DEFAULTS.fakeReportDarkOrange}–${TRUST_DEFAULTS.fakeReportRed - 1} / ≥${TRUST_DEFAULTS.fakeReportRed}`,
    ],
    [
      t.trust.settings.unavailableThresholds,
      `1 / ${TRUST_DEFAULTS.unavailableReportOrange}–${TRUST_DEFAULTS.unavailableReportRed - 1} / ≥${TRUST_DEFAULTS.unavailableReportRed}`,
    ],
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t.trust.settings.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t.trust.settings.subtitle}
        </p>
      </div>

      <dl className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex items-center justify-between gap-4 border-b border-border px-4 py-3 last:border-0"
          >
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="font-mono text-sm text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
