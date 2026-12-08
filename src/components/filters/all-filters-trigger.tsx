"use client";

import { useId, useState, type FormEvent } from "react";
import { SlidersHorizontalIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Locale } from "@/i18n/routing";
import {
  AMENITY_GROUPS,
  AMENITY_LABELS,
  VIEW_GROUPS,
  VIEW_LABELS,
} from "@/lib/data/taxonomy";
import { formatAreaInput, parseAreaToM2 } from "@/lib/format/area";
import { AMENITIES, VIEWS } from "@/lib/filters/schema";
import type { Amenity, ListingFilters, ViewId } from "@/types/listing";

import { filterPillClassName } from "./filter-pill";

const FORM_ID = "all-filters-form";
const FIRST_FIELD_ID = "all-filters-first";

const SECTION_LEGEND = "text-sm font-semibold text-ink";
const CHECK_ROW =
  "flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-sm text-ink transition-colors hover:bg-muted";

export interface AllFiltersValues {
  amenities: Amenity[] | null;
  views: ViewId[] | null;
  minArea: number | null;
  maxArea: number | null;
  keywords: string | null;
  hideFake: boolean;
  hideStale: boolean;
  hideUnavailableReports: boolean;
}

export interface AllFiltersTriggerProps {
  /** Amenities, views, size and keywords — the modal-only groups. */
  count: number;
  locale: Locale;
  filters: ListingFilters;
  onApply: (values: AllFiltersValues) => void;
}

function toggleValue<T extends string>(
  values: readonly T[],
  value: T,
  checked: boolean,
): T[] {
  return checked
    ? [...values, value]
    : values.filter((candidate) => candidate !== value);
}

function orderedSelection<T extends string>(
  values: readonly T[],
  options: readonly T[],
): T[] | null {
  const selected = options.filter((option) => values.includes(option));

  return selected.length > 0 ? selected : null;
}

/**
 * "All filters" dialog: amenities, views, size and keywords.
 *
 * Drafts are local until Apply. Closing via X, Esc or the backdrop discards
 * them; Clear all resets only these four sections.
 */
export function AllFiltersTrigger({
  count,
  locale,
  filters,
  onApply,
}: AllFiltersTriggerProps) {
  const t = useTranslations("filters.allFilters");
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState(0);

  function handleOpenChange(next: boolean) {
    if (next) {
      setSession((current) => current + 1);
    }

    setOpen(next);
  }

  function apply(values: AllFiltersValues) {
    onApply(values);
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <button
          type="button"
          className={filterPillClassName(count > 0)}
          aria-label={count > 0 ? t("labelWithCount", { count }) : t("label")}
        >
          <SlidersHorizontalIcon aria-hidden="true" className="size-4" />
          {t("label")}
          {count > 0 ? (
            <span className="inline-flex size-5 items-center justify-center rounded-full bg-brand text-[11px] font-semibold text-brand-foreground">
              {count}
            </span>
          ) : null}
        </button>
      </DialogTrigger>

      <DialogContent
        showCloseButton={false}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          document.getElementById(FIRST_FIELD_ID)?.focus();
        }}
        className="flex max-h-[85dvh] max-w-[560px] flex-col gap-0 overflow-hidden p-0 max-md:top-0 max-md:left-0 max-md:h-dvh max-md:max-h-none max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-none max-md:border-0"
      >
        <AllFiltersBody
          key={session}
          locale={locale}
          filters={filters}
          onApply={apply}
        />
      </DialogContent>
    </Dialog>
  );
}

function AllFiltersBody({
  locale,
  filters,
  onApply,
}: {
  locale: Locale;
  filters: ListingFilters;
  onApply: (values: AllFiltersValues) => void;
}) {
  const t = useTranslations("filters.allFilters");
  const minId = useId();
  const maxId = useId();
  const keywordsId = useId();
  const sizeHintId = useId();
  const sizeErrorId = useId();

  const [amenities, setAmenities] = useState<Amenity[]>(
    filters.amenities ?? [],
  );
  const [views, setViews] = useState<ViewId[]>(filters.views ?? []);
  const [minArea, setMinArea] = useState(() =>
    formatAreaInput(filters.minArea, locale),
  );
  const [maxArea, setMaxArea] = useState(() =>
    formatAreaInput(filters.maxArea, locale),
  );
  const [keywords, setKeywords] = useState(filters.keywords ?? "");
  const [hideFake, setHideFake] = useState(filters.hideFake ?? false);
  const [hideStale, setHideStale] = useState(filters.hideStale ?? false);
  const [hideUnavailableReports, setHideUnavailableReports] = useState(
    filters.hideUnavailableReports ?? false,
  );
  const [sizeError, setSizeError] = useState(false);

  function clearAll() {
    setAmenities([]);
    setViews([]);
    setMinArea("");
    setMaxArea("");
    setKeywords("");
    setHideFake(false);
    setHideStale(false);
    setHideUnavailableReports(false);
    setSizeError(false);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const minRaw = minArea.trim();
    const maxRaw = maxArea.trim();
    const parsedMin = minRaw ? parseAreaToM2(minRaw, locale) : null;
    const parsedMax = maxRaw ? parseAreaToM2(maxRaw, locale) : null;

    if (
      (minRaw.length > 0 && parsedMin === null) ||
      (maxRaw.length > 0 && parsedMax === null)
    ) {
      setSizeError(true);
      return;
    }

    setSizeError(false);

    let nextMin = parsedMin;
    let nextMax = parsedMax;

    if (nextMin !== null && nextMax !== null && nextMin > nextMax) {
      [nextMin, nextMax] = [nextMax, nextMin];
    }

    onApply({
      amenities: orderedSelection(amenities, AMENITIES),
      views: orderedSelection(views, VIEWS),
      minArea: nextMin,
      maxArea: nextMax,
      keywords: keywords.trim() || null,
      hideFake,
      hideStale,
      hideUnavailableReports,
    });
  }

  const describedBy = sizeError ? `${sizeHintId} ${sizeErrorId}` : sizeHintId;

  return (
    <>
      <div className="flex items-start justify-between gap-3 border-b border-border px-6 py-4">
        <div className="min-w-0">
          <DialogTitle className="font-display text-xl">
            {t("title")}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t("description")}
          </DialogDescription>
        </div>
        <DialogClose asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("close")}
          >
            <XIcon aria-hidden="true" className="size-5" />
          </Button>
        </DialogClose>
      </div>

      <form
        id={FORM_ID}
        onSubmit={handleSubmit}
        className="min-h-0 flex-1 space-y-7 overflow-y-auto px-6 py-5"
      >
        <fieldset className="min-w-0">
          <legend className={SECTION_LEGEND}>{t("amenities")}</legend>
          <div className="mt-2 space-y-4">
            {AMENITY_GROUPS.map((group, groupIndex) => (
              <div key={group.id}>
                <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {group.label[locale]}
                </h3>
                <div className="mt-1 grid grid-cols-2 gap-x-4 gap-y-0.5 sm:grid-cols-3">
                  {group.amenities.map((amenity, index) => (
                    <label key={amenity} className={CHECK_ROW}>
                      <Checkbox
                        id={
                          groupIndex === 0 && index === 0
                            ? FIRST_FIELD_ID
                            : undefined
                        }
                        aria-label={AMENITY_LABELS[amenity][locale]}
                        checked={amenities.includes(amenity)}
                        onCheckedChange={(checked) =>
                          setAmenities((current) =>
                            toggleValue(current, amenity, checked === true),
                          )
                        }
                      />
                      <span>{AMENITY_LABELS[amenity][locale]}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </fieldset>

        <fieldset className="min-w-0">
          <legend className={SECTION_LEGEND}>{t("views")}</legend>
          <div className="mt-2 space-y-4">
            {VIEW_GROUPS.map((group) => (
              <div key={group.id}>
                <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {group.label[locale]}
                </h3>
                <div className="mt-1 grid grid-cols-2 gap-x-4 gap-y-0.5 sm:grid-cols-3">
                  {group.views.map((view) => (
                    <label key={view} className={CHECK_ROW}>
                      <Checkbox
                        aria-label={VIEW_LABELS[view][locale]}
                        checked={views.includes(view)}
                        onCheckedChange={(checked) =>
                          setViews((current) =>
                            toggleValue(current, view, checked === true),
                          )
                        }
                      />
                      <span>{VIEW_LABELS[view][locale]}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </fieldset>

        <fieldset className="min-w-0">
          <legend className={SECTION_LEGEND}>{t("propertyDetails")}</legend>

          <fieldset className="mt-2 min-w-0">
            <legend className="mb-1 text-sm font-medium text-ink">
              {t("size")}
            </legend>
            <div className="grid grid-cols-[1fr_auto_1fr_auto] items-end gap-2">
              <div className="space-y-1.5">
                <Label
                  htmlFor={minId}
                  className="text-xs text-muted-foreground"
                >
                  {t("min")}
                </Label>
                <Input
                  id={minId}
                  inputMode="decimal"
                  value={minArea}
                  onChange={(event) => {
                    setMinArea(event.target.value);
                    setSizeError(false);
                  }}
                  aria-invalid={sizeError || undefined}
                  aria-describedby={describedBy}
                  className="h-10"
                />
              </div>

              <span
                aria-hidden="true"
                className="pb-2.5 text-sm text-muted-foreground"
              >
                –
              </span>

              <div className="space-y-1.5">
                <Label
                  htmlFor={maxId}
                  className="text-xs text-muted-foreground"
                >
                  {t("max")}
                </Label>
                <Input
                  id={maxId}
                  inputMode="decimal"
                  value={maxArea}
                  onChange={(event) => {
                    setMaxArea(event.target.value);
                    setSizeError(false);
                  }}
                  aria-invalid={sizeError || undefined}
                  aria-describedby={describedBy}
                  className="h-10"
                />
              </div>

              <span className="pb-2.5 text-sm text-muted-foreground">
                {t("unit")}
              </span>
            </div>

            <p id={sizeHintId} className="mt-2 text-xs text-muted-foreground">
              {t("sizeHint")}
            </p>
            {sizeError ? (
              <p
                id={sizeErrorId}
                aria-live="polite"
                className="mt-1 text-xs text-destructive"
              >
                {t("sizeError")}
              </p>
            ) : null}
          </fieldset>
        </fieldset>

        <fieldset className="min-w-0">
          <legend className={SECTION_LEGEND}>{t("trustReports")}</legend>
          <div className="mt-2 space-y-0.5">
            <label className={CHECK_ROW}>
              <Checkbox
                aria-label={t("hideFake")}
                checked={hideFake}
                onCheckedChange={(checked) => setHideFake(checked === true)}
              />
              <span>{t("hideFake")}</span>
            </label>
          </div>
        </fieldset>

        <fieldset className="min-w-0">
          <legend className={SECTION_LEGEND}>{t("availability")}</legend>
          <div className="mt-2 space-y-0.5">
            <label className={CHECK_ROW}>
              <Checkbox
                aria-label={t("hideStale")}
                checked={hideStale}
                onCheckedChange={(checked) => setHideStale(checked === true)}
              />
              <span>{t("hideStale")}</span>
            </label>
            <label className={CHECK_ROW}>
              <Checkbox
                aria-label={t("hideUnavailableReports")}
                checked={hideUnavailableReports}
                onCheckedChange={(checked) =>
                  setHideUnavailableReports(checked === true)
                }
              />
              <span>{t("hideUnavailableReports")}</span>
            </label>
          </div>
        </fieldset>

        <fieldset className="min-w-0">
          <legend className={SECTION_LEGEND}>{t("keywords")}</legend>
          <Label htmlFor={keywordsId} className="sr-only">
            {t("keywords")}
          </Label>
          <Input
            id={keywordsId}
            value={keywords}
            onChange={(event) => setKeywords(event.target.value)}
            maxLength={120}
            placeholder={t("keywordsPlaceholder")}
            className="mt-1 h-10"
          />
        </fieldset>
      </form>

      <div className="flex items-center justify-between gap-3 border-t border-border px-6 py-4">
        <Button type="button" variant="outline" onClick={clearAll}>
          {t("clearAll")}
        </Button>
        <Button type="submit" form={FORM_ID}>
          {t("apply")}
        </Button>
      </div>
    </>
  );
}
