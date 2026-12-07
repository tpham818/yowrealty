"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useTranslations } from "next-intl";

import {
  requestReportLinkAction,
  type ReportLinkState,
} from "@/app/[locale]/report/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Locale } from "@/i18n/routing";

const INITIAL: ReportLinkState = { status: "idle" };

export function ReportLinkForm({
  locale,
  next,
  backHref,
}: {
  locale: Locale;
  next: string;
  backHref: string;
}) {
  const t = useTranslations("reports");
  const [state, formAction, pending] = useActionState(
    requestReportLinkAction,
    INITIAL,
  );
  const errorMessage =
    state.status === "error"
      ? state.code === "validation"
        ? t("login.errors.validation")
        : state.code === "rate"
          ? t("login.errors.rate")
          : state.code === "unavailable"
            ? t("login.errors.unavailable")
            : t("login.errors.send")
      : null;

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="next" value={next} />

      <div className="space-y-2">
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t("login.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("login.description")}
        </p>
      </div>

      {state.status === "sent" ? (
        <p
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900"
        >
          {t("login.sent")}
        </p>
      ) : null}

      {errorMessage ? (
        <p role="alert" className="text-sm text-red-700">
          {errorMessage}
        </p>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="report-email">{t("login.email")}</Label>
        <Input
          id="report-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? t("login.sending") : t("login.submit")}
        </Button>
        <Link
          href={backHref}
          className="text-sm font-medium text-ink underline-offset-4 hover:underline"
        >
          {t("backToListing")}
        </Link>
      </div>
    </form>
  );
}
