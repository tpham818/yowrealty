import { Bath, BedDouble, Maximize, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import type { Locale } from "@/i18n/routing";
import { formatArea, formatAreaRange } from "@/lib/format/area";
import { formatNumber } from "@/lib/format/number";
import type { ListingSummary } from "@/types/listing";
import { cn } from "@/lib/utils";

export interface SpecRowProps {
  summary: ListingSummary;
  locale: Locale;
  /** Land listings hide bed/bath specs. */
  showBeds?: boolean;
  showBaths?: boolean;
  className?: string;
}

interface SpecItem {
  key: string;
  icon: LucideIcon;
  label: string;
}

function formatCountRange(min: number, max: number, locale: Locale): string {
  const minLabel = formatNumber(min, locale);

  if (min === max) {
    return minLabel;
  }

  return `${minLabel}–${formatNumber(max, locale)}`;
}

function SpecList({
  items,
  className,
}: {
  items: SpecItem[];
  className?: string;
}) {
  if (items.length === 0) {
    return null;
  }

  return (
    <ul
      className={cn(
        "flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground",
        className,
      )}
    >
      {items.map((item, index) => {
        const Icon = item.icon;
        const hasNext = index < items.length - 1;

        return (
          <li key={item.key} className="inline-flex items-center gap-1.5">
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
            {hasNext ? (
              <span aria-hidden="true" className="text-border">
                ·
              </span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function buildItems(
  summary: ListingSummary,
  locale: Locale,
  range: boolean,
  showBeds: boolean,
  showBaths: boolean,
  labels: { beds: string; baths: string },
): SpecItem[] {
  const items: SpecItem[] = [];

  if (showBeds) {
    const count = range
      ? formatCountRange(summary.minBeds, summary.maxBeds, locale)
      : formatNumber(summary.minBeds, locale);

    items.push({
      key: "beds",
      icon: BedDouble,
      label: `${count} ${labels.beds}`,
    });
  }

  if (showBaths) {
    const count = range
      ? formatCountRange(summary.minBaths, summary.maxBaths, locale)
      : formatNumber(summary.minBaths, locale);

    items.push({
      key: "baths",
      icon: Bath,
      label: `${count} ${labels.baths}`,
    });
  }

  items.push({
    key: "area",
    icon: Maximize,
    label: range
      ? formatAreaRange(summary.minAreaM2, summary.maxAreaM2, locale)
      : formatArea(summary.minAreaM2, locale),
  });

  return items;
}

/**
 * One-line specs for a single-value listing: `4 PN · 3 PT · 220 m²`.
 * Buildings use `RangeSpecRow` instead.
 */
export function SpecRow({
  summary,
  locale,
  showBeds = true,
  showBaths = true,
  className,
}: SpecRowProps) {
  const t = useTranslations("listing");

  const items = buildItems(summary, locale, false, showBeds, showBaths, {
    beds: t("specs.bedsShort"),
    baths: t("specs.bathsShort"),
  });

  return <SpecList items={items} className={className} />;
}

/**
 * One-line range specs for a building: `1–3 PN · 1–2 PT · 45–118 m²`.
 * Ranges use an en dash; equal min/max collapse to a single value.
 */
export function RangeSpecRow({
  summary,
  locale,
  showBeds = true,
  showBaths = true,
  className,
}: SpecRowProps) {
  const t = useTranslations("listing");

  const items = buildItems(summary, locale, true, showBeds, showBaths, {
    beds: t("specs.bedsShort"),
    baths: t("specs.bathsShort"),
  });

  return <SpecList items={items} className={className} />;
}
