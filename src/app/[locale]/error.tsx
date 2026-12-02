"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default function LocaleError({
  error,
  reset,
}: {
  error: unknown;
  reset: () => void;
}) {
  const t = useTranslations("seo");

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      console.error(error);
    }
  }, [error]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
        500
      </p>
      <h1 className="font-display text-3xl font-semibold text-ink">
        {t("errorTitle")}
      </h1>
      <p className="max-w-md text-muted-foreground">{t("errorDescription")}</p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        <Button type="button" size="lg" onClick={reset}>
          {t("errorRetry")}
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/">{t("notFoundBackHome")}</Link>
        </Button>
      </div>
    </div>
  );
}
