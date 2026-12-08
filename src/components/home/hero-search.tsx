"use client";

import { useId, useState, type FormEvent } from "react";
import { SearchIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { useRouter } from "@/i18n/navigation";
import { PROPERTY_TYPES } from "@/lib/filters/schema";
import type { PropertyType } from "@/types/listing";

type SearchMode = "buy" | "rent";

/**
 * Landing-page search. The two dropdowns choose the route (buy/rent) and an
 * optional property type. Submitting navigates to the matching results route
 * and keeps the locale through next-intl's router.
 */
export function HeroSearch() {
  const t = useTranslations("home.search");
  const typeLabels = useTranslations("filters.propertyType.options");
  const locale = useLocale();
  const router = useRouter();
  const kindId = useId();
  const typeId = useId();
  const [mode, setMode] = useState<SearchMode>("buy");
  const [propertyType, setPropertyType] = useState<PropertyType | "">("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const params = new URLSearchParams();

    if (propertyType) {
      params.set("types", propertyType);
    }

    const search = params.toString();
    router.push(`/${mode}${search ? `?${search}` : ""}`);
  }

  return (
    <div className="w-full max-w-[640px] rounded-xl bg-card p-4 text-card-foreground shadow-lg sm:p-5">
      <form
        action={`/${locale}/${mode}`}
        method="get"
        onSubmit={handleSubmit}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <div className="min-w-0 flex-1">
          <Label htmlFor={kindId} className="sr-only">
            {t("kindLabel")}
          </Label>
          <NativeSelect
            id={kindId}
            value={mode}
            onChange={(event) => setMode(event.target.value as SearchMode)}
            className="h-11 bg-card"
          >
            {(["buy", "rent"] as const).map((value) => (
              <option key={value} value={value}>
                {t(`tabs.${value}`)}
              </option>
            ))}
          </NativeSelect>
        </div>

        <div className="min-w-0 flex-1">
          <Label htmlFor={typeId} className="sr-only">
            {t("typeLabel")}
          </Label>
          <NativeSelect
            id={typeId}
            name="types"
            value={propertyType}
            onChange={(event) =>
              setPropertyType(event.target.value as PropertyType | "")
            }
            className="h-11 bg-card"
          >
            <option value="">{t("anyType")}</option>
            {PROPERTY_TYPES.map((type) => (
              <option key={type} value={type}>
                {typeLabels(type)}
              </option>
            ))}
          </NativeSelect>
        </div>

        <Button type="submit" size="lg" className="h-11 shrink-0">
          <SearchIcon aria-hidden="true" />
          {t("submit")}
        </Button>
      </form>
    </div>
  );
}
