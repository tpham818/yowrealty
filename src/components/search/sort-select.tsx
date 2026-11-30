"use client";

import { useTranslations } from "next-intl";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ListingSort } from "@/types/listing";

type SortLabelKey = "recommended" | "priceAsc" | "priceDesc" | "newest";

const SORT_OPTIONS: { value: ListingSort; key: SortLabelKey }[] = [
  { value: "recommended", key: "recommended" },
  { value: "price-asc", key: "priceAsc" },
  { value: "price-desc", key: "priceDesc" },
  { value: "newest", key: "newest" },
];

export function SortSelect({
  value,
  onChange,
}: {
  value: ListingSort;
  onChange: (value: ListingSort) => void;
}) {
  const t = useTranslations("filters.results");

  return (
    <Select
      value={value}
      onValueChange={(next) => onChange(next as ListingSort)}
    >
      <SelectTrigger size="sm" aria-label={t("sortLabel")}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        {SORT_OPTIONS.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {t(`sort.${option.key}`)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
