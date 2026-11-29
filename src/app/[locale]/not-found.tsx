import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";

export default function NotFoundPage() {
  const t = useTranslations("seo");

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
        404
      </p>
      <h1 className="text-3xl font-semibold tracking-tight">
        {t("notFoundTitle")}
      </h1>
      <p className="max-w-md text-muted-foreground">
        {t("notFoundDescription")}
      </p>
      <Link
        className="text-sm font-medium underline underline-offset-4"
        href="/"
      >
        {t("notFoundBackHome")}
      </Link>
    </main>
  );
}
