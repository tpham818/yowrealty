import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";

const linkClass =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold text-ink transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none";

export default function NotFoundPage() {
  const t = useTranslations("seo");

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
        404
      </p>
      <h1 className="font-display text-3xl font-semibold text-ink">
        {t("notFoundTitle")}
      </h1>
      <p className="max-w-md text-muted-foreground">
        {t("notFoundDescription")}
      </p>
      <nav
        aria-label={t("notFoundTitle")}
        className="mt-2 flex flex-wrap items-center justify-center gap-2"
      >
        <Link
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-brand-foreground transition-colors hover:bg-brand/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
          href="/"
        >
          {t("notFoundBackHome")}
        </Link>
        <Link className={linkClass} href="/buy">
          {t("notFoundBrowseBuy")}
        </Link>
        <Link className={linkClass} href="/rent">
          {t("notFoundBrowseRent")}
        </Link>
      </nav>
    </div>
  );
}
