"use client";

import { useId, useState } from "react";
import { ChevronDownIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Locale } from "@/i18n/routing";
import { VND_PER_USD } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import {
  getMaxPriceOptions,
  getPriceOptions,
} from "@/lib/filters/price-buckets";
import { formatPriceFilterValue } from "@/lib/filters/price-label";
import type { ListingKind } from "@/types/listing";

import { filterPillClassName } from "./filter-pill";

const ANY = "any";

export interface PriceFilterProps {
  kind: ListingKind;
  locale: Locale;
  minPrice?: number;
  maxPrice?: number;
  onChange: (values: {
    minPrice: number | null;
    maxPrice: number | null;
  }) => void;
}

function toNumber(value: string): number | undefined {
  return value === ANY ? undefined : Number(value);
}

/** Price popover with canonical VND boundaries and localized labels. */
export function PriceFilter({
  kind,
  locale,
  minPrice,
  maxPrice,
  onChange,
}: PriceFilterProps) {
  const t = useTranslations("filters.price");
  const minId = useId();
  const maxId = useId();
  const [open, setOpen] = useState(false);
  const [draftMin, setDraftMin] = useState<number | undefined>(minPrice);
  const [draftMax, setDraftMax] = useState<number | undefined>(maxPrice);

  const options = getPriceOptions(kind, locale);
  const maxOptions = getMaxPriceOptions(kind, locale, draftMin);
  const active = minPrice !== undefined || maxPrice !== undefined;
  const value = formatPriceFilterValue(kind, minPrice, maxPrice, locale);

  const triggerText = value
    ? `${t("label")}: ${
        value.mode === "min"
          ? t("from", { price: value.text })
          : value.mode === "max"
            ? t("upTo", { price: value.text })
            : value.text
      }`
    : t("label");

  function handleOpenChange(next: boolean) {
    if (next) {
      setDraftMin(minPrice);
      setDraftMax(maxPrice);
    }

    setOpen(next);
  }

  function handleMinChange(next: string) {
    const value = toNumber(next);

    setDraftMin(value);

    if (value !== undefined && draftMax !== undefined && draftMax <= value) {
      setDraftMax(undefined);
    }
  }

  function apply() {
    onChange({
      minPrice: draftMin ?? null,
      maxPrice: draftMax ?? null,
    });
    setOpen(false);
  }

  function clear() {
    setDraftMin(undefined);
    setDraftMax(undefined);
    onChange({ minPrice: null, maxPrice: null });
    setOpen(false);
  }

  return (
    <div className="group relative shrink-0">
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={filterPillClassName(active)}
            aria-label={triggerText}
          >
            {triggerText}
            <ChevronDownIcon aria-hidden="true" className="size-4 opacity-70" />
          </button>
        </PopoverTrigger>

        <PopoverContent align="start" className="w-80">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor={minId} className="text-xs text-muted-foreground">
                {t("min")}
              </Label>
              <Select
                value={draftMin === undefined ? ANY : String(draftMin)}
                onValueChange={handleMinChange}
              >
                <SelectTrigger id={minId} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ANY}>{t("any")}</SelectItem>
                  {options.map((option) => (
                    <SelectItem key={option.value} value={String(option.value)}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={maxId} className="text-xs text-muted-foreground">
                {t("max")}
              </Label>
              <Select
                value={draftMax === undefined ? ANY : String(draftMax)}
                onValueChange={(next) => setDraftMax(toNumber(next))}
              >
                <SelectTrigger id={maxId} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ANY}>{t("any")}</SelectItem>
                  {maxOptions.map((option) => (
                    <SelectItem key={option.value} value={String(option.value)}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {locale === "en" ? (
            <p className="mt-3 text-xs text-muted-foreground">
              {t("conversionNote", {
                rate: formatNumber(VND_PER_USD, locale),
              })}
            </p>
          ) : null}

          <div className="mt-4 flex items-center justify-between gap-2">
            <Button type="button" variant="outline" onClick={clear}>
              {t("clear")}
            </Button>
            <Button type="button" onClick={apply}>
              {t("apply")}
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      {active ? (
        <button
          type="button"
          onClick={clear}
          aria-label={t("clear")}
          className="absolute -top-1.5 -right-1.5 z-10 flex size-5 items-center justify-center rounded-full border border-border bg-card text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <XIcon aria-hidden="true" className="size-3" />
        </button>
      ) : null}
    </div>
  );
}
