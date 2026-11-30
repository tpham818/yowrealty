"use client";

import { useState } from "react";
import { ChevronDownIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { PROPERTY_TYPES } from "@/lib/filters/schema";
import type { PropertyType } from "@/types/listing";

import { filterPillClassName } from "./filter-pill";

export interface PropertyTypeFilterProps {
  types?: PropertyType[];
  onChange: (types: PropertyType[] | null) => void;
}

/** Multi-select property types (OR within the selected set). */
export function PropertyTypeFilter({
  types,
  onChange,
}: PropertyTypeFilterProps) {
  const t = useTranslations("filters.propertyType");
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<PropertyType[]>(types ?? []);

  const count = types?.length ?? 0;
  const triggerText = count > 0 ? t("withCount", { count }) : t("label");

  function handleOpenChange(next: boolean) {
    if (next) {
      setDraft(types ?? []);
    }

    setOpen(next);
  }

  function toggle(type: PropertyType, checked: boolean) {
    setDraft((current) =>
      checked
        ? [...current, type]
        : current.filter((candidate) => candidate !== type),
    );
  }

  function apply() {
    const ordered = PROPERTY_TYPES.filter((type) => draft.includes(type));

    onChange(ordered.length > 0 ? ordered : null);
    setOpen(false);
  }

  function clear() {
    setDraft([]);
    onChange(null);
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={filterPillClassName(count > 0)}
          aria-label={triggerText}
        >
          {triggerText}
          <ChevronDownIcon aria-hidden="true" className="size-4 opacity-70" />
        </button>
      </PopoverTrigger>

      <PopoverContent align="start" className="w-72">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-ink">
            {t("label")}
          </legend>
          <div className="space-y-0.5">
            {PROPERTY_TYPES.map((type) => {
              const checked = draft.includes(type);

              return (
                <label
                  key={type}
                  className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-sm text-ink transition-colors hover:bg-muted"
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(value) => toggle(type, value === true)}
                  />
                  <span>{t(`options.${type}`)}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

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
  );
}
