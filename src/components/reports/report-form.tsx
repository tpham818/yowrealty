"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";

import {
  submitReportAction,
  type SubmitReportState,
} from "@/app/[locale]/report/actions";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";

const CATEGORIES = ["fake", "unavailable", "wrong_info", "duplicate"] as const;

const INITIAL: SubmitReportState = { status: "idle" };

export function ReportForm({
  listingId,
  locale,
  reportedCategories,
}: {
  listingId: string;
  locale: Locale;
  reportedCategories: string[];
}) {
  const t = useTranslations("reports.form");
  const [state, formAction, pending] = useActionState(
    submitReportAction,
    INITIAL,
  );
  const errorMessage =
    state.status === "error"
      ? state.code === "auth"
        ? t("errors.auth")
        : state.code === "validation"
          ? t("errors.validation")
          : state.code === "rate"
            ? t("errors.rate")
            : state.code === "locked"
              ? t("errors.locked")
              : state.code === "hidden"
                ? t("errors.hidden")
                : t("errors.notfound")
      : null;

  if (state.status === "ok") {
    return (
      <p
        role="status"
        className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-900"
      >
        {t("success")}
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="listingId" value={listingId} />
      <input type="hidden" name="locale" value={locale} />

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-ink">
          {t("choose")}
        </legend>
        {CATEGORIES.map((category) => {
          const already = reportedCategories.includes(category);

          return (
            <label
              key={category}
              className="flex cursor-pointer items-start gap-2 rounded-lg border border-border bg-background p-3 text-sm text-ink has-checked:border-ink"
            >
              <input
                type="radio"
                name="category"
                value={category}
                required
                disabled={already}
                className="mt-0.5"
              />
              <span>
                {t(`categories.${category}`)}
                {already ? (
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {t("already")}
                  </span>
                ) : null}
              </span>
            </label>
          );
        })}
      </fieldset>

      {errorMessage ? (
        <p role="alert" className="text-sm text-red-700">
          {errorMessage}
        </p>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? t("sending") : t("submit")}
      </Button>
    </form>
  );
}
