import { AdminShell } from "@/components/admin/shell";
import { requireAdmin } from "@/lib/admin/auth";
import { getAdminDictionary } from "@/lib/admin/locale";

/**
 * Auth guard for every dashboard page. The login screen lives outside this
 * group, so it is the only `/admin` route reachable without a session.
 */
export const instant = false;

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdmin();

  const { locale, t } = await getAdminDictionary();

  return (
    <AdminShell t={t} locale={locale}>
      {children}
    </AdminShell>
  );
}
