import { ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import type { ListingBreadcrumb } from "@/lib/listings/breadcrumbs";

export interface ListingBreadcrumbsProps {
  items: readonly ListingBreadcrumb[];
}

/** Locale-aware breadcrumb trail; the final crumb is the current page. */
export function ListingBreadcrumbs({ items }: ListingBreadcrumbsProps) {
  const t = useTranslations("listing");

  return (
    <nav aria-label={t("breadcrumbLabel")} className="py-4">
      <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;

          return (
            <li
              key={`${item.href}-${index}`}
              className="inline-flex min-w-0 items-center gap-1"
            >
              {index > 0 ? (
                <ChevronRightIcon
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-border"
                />
              ) : null}

              {isLast ? (
                <span aria-current="page" className="truncate text-ink">
                  {item.name}
                </span>
              ) : (
                <Link
                  href={item.href}
                  className="truncate rounded-sm underline-offset-4 transition-colors hover:text-ink hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                  {item.name}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
