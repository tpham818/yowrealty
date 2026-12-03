import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { LocaleToggle } from "@/components/admin/locale-toggle";
import { LoginForm } from "@/components/admin/login-form";
import { getTurnstileSiteKey } from "@/lib/contact/config";
import { isAdminConfigured, isAdminSessionValid } from "@/lib/admin/auth";
import { getAdminDictionary } from "@/lib/admin/locale";
import { safeNextPath } from "@/lib/admin/navigation";

export const metadata: Metadata = {
  title: "Sign in",
};

export const instant = false;

// Turnstile + bcrypt can take longer than the default function budget.
export const maxDuration = 30;

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // The page reads the session cookie and the current time, so it must render
  // per request instead of being prerendered.
  await connection();

  if (await isAdminSessionValid()) {
    redirect("/admin");
  }

  const { locale, t } = await getAdminDictionary();
  const params = await searchParams;
  const rawNext = Array.isArray(params.next) ? params.next[0] : params.next;
  const nextPath = safeNextPath(rawNext);
  const configured = isAdminConfigured();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex w-full max-w-5xl items-center gap-3 px-4 py-3 sm:px-6">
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

          <LocaleToggle
            locale={locale}
            label={t.locale.label}
            names={t.locale}
            className="ml-auto"
          />
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12 sm:px-6"
      >
        <div className="rounded-2xl border border-border bg-card p-6 shadow-card sm:p-8">
          <h1 className="font-display text-2xl font-semibold text-ink">
            {t.login.title}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t.login.subtitle}
          </p>

          {!configured ? (
            <p
              role="alert"
              className="mt-5 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              {t.login.errors.config}
            </p>
          ) : (
            <div className="mt-6">
              <LoginForm
                t={t}
                locale={locale}
                nextPath={nextPath}
                siteKey={getTurnstileSiteKey()}
                configured={configured}
              />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
