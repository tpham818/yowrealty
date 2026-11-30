"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Locale } from "@/i18n/routing";
import { switchListingKind } from "@/lib/filters/schema";
import type { ListingFilters, ListingKind } from "@/types/listing";

export interface ListingKindSelectProps {
  kind: ListingKind;
  filters: ListingFilters;
  locale: Locale;
}

/**
 * Switching kind is the only quick-filter action that changes route. Price is
 * dropped because sale and rent ranges are not comparable.
 */
export function ListingKindSelect({
  kind,
  filters,
  locale,
}: ListingKindSelectProps) {
  const t = useTranslations("filters.kind");
  const router = useRouter();

  function handleChange(next: string) {
    if (next === kind) {
      return;
    }

    router.push(switchListingKind(next as ListingKind, filters, locale));
  }

  return (
    <Select value={kind} onValueChange={handleChange}>
      <SelectTrigger
        aria-label={t("label")}
        className="h-10 shrink-0 rounded-full border-input bg-card px-4 text-sm font-medium"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="start">
        <SelectItem value="sale">{t("sale")}</SelectItem>
        <SelectItem value="rent">{t("rent")}</SelectItem>
      </SelectContent>
    </Select>
  );
}
