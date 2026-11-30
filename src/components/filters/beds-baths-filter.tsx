"use client";

import { useState } from "react";
import { ChevronDownIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { Locale } from "@/i18n/routing";
import { formatNumber } from "@/lib/format/number";

import { filterPillClassName } from "./filter-pill";

const BED_OPTIONS = [1, 2, 3, 4, 5] as const;
const BATH_OPTIONS = [1, 1.5, 2, 3, 4] as const;

const PILL_BASE =
  "inline-flex h-9 items-center justify-center rounded-full border px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none";

export interface BedsBathsFilterProps {
  locale: Locale;
  beds?: number;
  baths?: number;
  onChange: (values: { beds?: number | null; baths?: number | null }) => void;
}

export function BedsBathsFilter({
  locale,
  beds,
  baths,
  onChange,
}: BedsBathsFilterProps) {
  const t = useTranslations("filters.bedsBaths");
  const specs = useTranslations("listing.specs");
  const [open, setOpen] = useState(false);

  const active = beds !== undefined || baths !== undefined;
  const selected = [
    beds !== undefined
      ? `${formatNumber(beds, locale, { maximumFractionDigits: 1 })}+ ${specs("bedsShort")}`
      : null,
    baths !== undefined
      ? `${formatNumber(baths, locale, { maximumFractionDigits: 1 })}+ ${specs("bathsShort")}`
      : null,
  ].filter(Boolean);
  const triggerText = selected.length > 0 ? selected.join(", ") : t("label");

  function select(field: "beds" | "baths", value: number | null) {
    onChange({ [field]: value });
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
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
        <div className="grid grid-cols-2 gap-5">
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-ink">
              {t("beds")}
            </legend>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                aria-pressed={beds === undefined}
                onClick={() => select("beds", null)}
                className={`${PILL_BASE} ${
                  beds === undefined
                    ? "border-brand bg-brand text-brand-foreground"
                    : "border-input bg-card text-ink hover:bg-muted"
                }`}
              >
                {t("any")}
              </button>
              {BED_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={beds === option}
                  onClick={() => select("beds", option)}
                  className={`${PILL_BASE} ${
                    beds === option
                      ? "border-brand bg-brand text-brand-foreground"
                      : "border-input bg-card text-ink hover:bg-muted"
                  }`}
                >
                  {formatNumber(option, locale)}+
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-ink">
              {t("baths")}
            </legend>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                aria-pressed={baths === undefined}
                onClick={() => select("baths", null)}
                className={`${PILL_BASE} ${
                  baths === undefined
                    ? "border-brand bg-brand text-brand-foreground"
                    : "border-input bg-card text-ink hover:bg-muted"
                }`}
              >
                {t("any")}
              </button>
              {BATH_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={baths === option}
                  onClick={() => select("baths", option)}
                  className={`${PILL_BASE} ${
                    baths === option
                      ? "border-brand bg-brand text-brand-foreground"
                      : "border-input bg-card text-ink hover:bg-muted"
                  }`}
                >
                  {formatNumber(option, locale, { maximumFractionDigits: 1 })}+
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      </PopoverContent>
    </Popover>
  );
}
