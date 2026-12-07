import Image from "next/image";
import Link from "next/link";

import { logoutAction } from "@/app/admin/actions/auth";
import { AdminNav } from "@/components/admin/admin-nav";
import { LocaleToggle } from "@/components/admin/locale-toggle";
import type { AdminLocale, AdminMessages } from "@/lib/admin/messages";

/** Shared dashboard chrome: brand, navigation, language toggle and logout. */
export function AdminShell({
  t,
  locale,
  children,
}: {
  t: AdminMessages;
  locale: AdminLocale;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <Link
            href="/admin"
            className="flex items-center gap-2 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            <Image
              src="/brand/logo.svg"
              alt={t.common.appName}
              width={220}
              height={44}
              className="h-7 w-auto"
            />
            <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold tracking-wide text-brand uppercase">
              {t.common.admin}
            </span>
          </Link>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <AdminNav
              label={t.common.admin}
              items={[
                { href: "/admin", label: t.nav.dashboard },
                { href: "/admin/listings", label: t.nav.listings },
                {
                  href: "/admin/queues/import",
                  label: t.nav.importQueue,
                },
                {
                  href: "/admin/queues/availability",
                  label: t.nav.availabilityQueue,
                },
                {
                  href: "/admin/queues/fake",
                  label: t.nav.fakeQueue,
                },
                {
                  href: "/admin/queues/duplicates",
                  label: t.nav.duplicateQueue,
                },
                { href: "/admin/posters", label: t.nav.posters },
                { href: "/admin/reports", label: t.nav.reports },
                { href: "/admin/suppressions", label: t.nav.suppressions },
                { href: "/admin/audit", label: t.nav.audit },
                { href: "/admin/settings", label: t.nav.settings },
              ]}
            />

            <a
              href={`/${locale}`}
              className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              {t.common.viewSite}
            </a>

            <LocaleToggle
              locale={locale}
              label={t.locale.label}
              names={t.locale}
            />

            <form action={logoutAction}>
              <button
                type="submit"
                className="rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                {t.common.logout}
              </button>
            </form>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8"
      >
        {children}
      </main>
    </div>
  );
}
