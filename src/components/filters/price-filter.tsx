"use client";

import { useId, useState } from "react";
import { ChevronDownIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import type { Locale } from "@/i18n/routing";
import {
  formatPriceShort,
  formatRentShort,
  VND_PER_USD,
} from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { formatPriceFilterValue } from "@/lib/filters/price-label";
import {
  formatPriceDisplayValue,
  formatPriceInputValue,
  fromDisplayPrice,
  getPriceStep,
  parsePriceInput,
  parsePriceInputToVnd,
  toDisplayPrice,
} from "@/lib/filters/price-range";
import type { ListingKind } from "@/types/listing";

import { filterPillClassName } from "./filter-pill";

export interface PriceFilterProps {
  kind: ListingKind;
  locale: Locale;
  minPrice?: number;
  maxPrice?: number;
  /** Canonical VND upper bound for the slider, derived from the listings. */
  priceCeiling: number;
  onChange: (values: {
    minPrice: number | null;
    maxPrice: number | null;
  }) => void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Price popover with a two-thumb slider and typed min/max fields. */
export function PriceFilter({
  kind,
  locale,
  minPrice,
  maxPrice,
  priceCeiling,
  onChange,
}: PriceFilterProps) {
  const t = useTranslations("filters.price");
  const minId = useId();
  const maxId = useId();
  const errorId = useId();
  const [open, setOpen] = useState(false);
  const [minText, setMinText] = useState("");
  const [maxText, setMaxText] = useState("");
  const [error, setError] = useState(false);

  const active = minPrice !== undefined || maxPrice !== undefined;
  const value = formatPriceFilterValue(kind, minPrice, maxPrice, locale);
  const baseCeilingVnd = Math.max(1, priceCeiling);
  const effectiveCeilingVnd = Math.max(
    baseCeilingVnd,
    minPrice ?? 0,
    maxPrice ?? 0,
  );
  const ceilingDisplay = Math.max(
    1,
    Math.round(toDisplayPrice(effectiveCeilingVnd, locale)),
  );
  const step = getPriceStep(ceilingDisplay);

  const parsedMin = parsePriceInput(minText, locale);
  const parsedMax = parsePriceInput(maxText, locale);
  const rawMin = parsedMin ?? 0;
  const rawMax = parsedMax ?? ceilingDisplay;
  const lowerDisplay = clamp(Math.min(rawMin, rawMax), 0, ceilingDisplay);
  const upperDisplay = clamp(Math.max(rawMin, rawMax), 0, ceilingDisplay);
  const lowerVnd = fromDisplayPrice(lowerDisplay, locale);
  const upperVnd = fromDisplayPrice(upperDisplay, locale);
  const upperAtCeiling =
    upperDisplay >= ceilingDisplay &&
    (parsedMax === null || parsedMax >= ceilingDisplay);

  function formatBound(vnd: number): string {
    return kind === "rent"
      ? formatRentShort(vnd, locale)
      : formatPriceShort(vnd, locale);
  }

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
      setMinText(formatPriceInputValue(minPrice, locale));
      setMaxText(formatPriceInputValue(maxPrice, locale));
      setError(false);
    }

    setOpen(next);
  }

  function handleMinInput(next: string) {
    setMinText(next);
    setError(false);
  }

  function handleMaxInput(next: string) {
    setMaxText(next);
    setError(false);
  }

  function formatInputOnBlur(
    text: string,
    setText: (value: string) => void,
  ): void {
    const parsed = parsePriceInput(text, locale);

    if (parsed !== null) {
      setText(formatPriceDisplayValue(parsed, locale));
    }
  }

  function handleSliderChange(next: number[]) {
    const [nextMin = 0, nextMax = ceilingDisplay] = next;

    setError(false);
    setMinText(nextMin <= 0 ? "" : formatPriceDisplayValue(nextMin, locale));
    setMaxText(
      nextMax >= ceilingDisplay ? "" : formatPriceDisplayValue(nextMax, locale),
    );
  }

  function apply() {
    const minRaw = minText.trim();
    const maxRaw = maxText.trim();
    const nextMin = parsePriceInputToVnd(minRaw, locale);
    const nextMax = parsePriceInputToVnd(maxRaw, locale);

    if ((minRaw && nextMin === null) || (maxRaw && nextMax === null)) {
      setError(true);
      return;
    }

    let appliedMin = nextMin === 0 ? null : nextMin;
    // At or beyond the slider ceiling means "no upper limit" — the ceiling
    // already sits above every listing.
    let appliedMax =
      nextMax !== null && nextMax >= baseCeilingVnd ? null : nextMax;

    if (appliedMin !== null && appliedMax !== null && appliedMin > appliedMax) {
      [appliedMin, appliedMax] = [appliedMax, appliedMin];
    }

    onChange({ minPrice: appliedMin, maxPrice: appliedMax });
    setOpen(false);
  }

  function clear() {
    setMinText("");
    setMaxText("");
    setError(false);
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
          <p className="text-sm font-medium text-ink">{t("rangeLabel")}</p>

          <div className="mt-3">
            <div className="mb-2 flex items-center justify-between gap-3 text-xs text-muted-foreground">
              <span>{formatBound(lowerVnd)}</span>
              <span>
                {formatBound(upperVnd)}
                {upperAtCeiling ? "+" : ""}
              </span>
            </div>
            <Slider
              aria-label={t("rangeLabel")}
              thumbLabels={[t("min"), t("max")]}
              min={0}
              max={ceilingDisplay}
              step={step}
              value={[lowerDisplay, upperDisplay]}
              onValueChange={handleSliderChange}
            />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor={minId} className="text-xs text-muted-foreground">
                {t("min")}
              </Label>
              <div className="relative">
                {locale === "en" ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground"
                  >
                    $
                  </span>
                ) : null}
                <Input
                  id={minId}
                  inputMode="numeric"
                  autoComplete="off"
                  value={minText}
                  onChange={(event) => handleMinInput(event.target.value)}
                  onBlur={() => formatInputOnBlur(minText, setMinText)}
                  placeholder={t("minPlaceholder")}
                  aria-invalid={error || undefined}
                  aria-describedby={error ? errorId : undefined}
                  className={locale === "en" ? "h-10 pl-7" : "h-10 pr-7"}
                />
                {locale === "vi" ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground"
                  >
                    ₫
                  </span>
                ) : null}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={maxId} className="text-xs text-muted-foreground">
                {t("max")}
              </Label>
              <div className="relative">
                {locale === "en" ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground"
                  >
                    $
                  </span>
                ) : null}
                <Input
                  id={maxId}
                  inputMode="numeric"
                  autoComplete="off"
                  value={maxText}
                  onChange={(event) => handleMaxInput(event.target.value)}
                  onBlur={() => formatInputOnBlur(maxText, setMaxText)}
                  placeholder={t("maxPlaceholder")}
                  aria-invalid={error || undefined}
                  aria-describedby={error ? errorId : undefined}
                  className={locale === "en" ? "h-10 pl-7" : "h-10 pr-7"}
                />
                {locale === "vi" ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground"
                  >
                    ₫
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {error ? (
            <p
              id={errorId}
              aria-live="polite"
              className="mt-2 text-xs text-destructive"
            >
              {t("invalid")}
            </p>
          ) : null}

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
