"use client";

import { hasLocale, useLocale, useTranslations } from "next-intl";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { routing, type Locale } from "@/i18n/routing";
import { useLocaleSwitch } from "@/lib/i18n/use-locale-switch";
import { cn } from "@/lib/utils";

import { LocaleFlag } from "./locale-flag";

export function LanguageSwitcher({ className }: { className?: string }) {
  const locale = useLocale();
  const t = useTranslations("nav");
  const switchLocale = useLocaleSwitch();

  const labels: Record<Locale, string> = {
    vi: t("languages.vi"),
    en: t("languages.en"),
  };

  function handleValueChange(value: string) {
    if (hasLocale(routing.locales, value) && value !== locale) {
      switchLocale(value);
    }
  }

  return (
    <Select value={locale} onValueChange={handleValueChange}>
      <SelectTrigger
        aria-label={t("languageSwitcherLabel")}
        className={cn(
          "h-9 w-auto gap-2 border-0 bg-transparent px-2 shadow-none hover:bg-accent focus-visible:ring-2",
          className,
        )}
      >
        <LocaleFlag locale={locale} />
        <span className="text-sm font-medium">{locale.toUpperCase()}</span>
      </SelectTrigger>
      <SelectContent
        // Radix's default item-aligned mode anchors the menu to a SelectValue
        // node inside the trigger. This trigger renders a flag and code instead,
        // so without one the portalled menu lands at the viewport's top-left.
        // Popper mode anchors the menu to the trigger and honours `align`.
        position="popper"
        align="end"
        // Navigating replaces the whole shell. Returning focus to the trigger
        // would leave focus inside the outgoing header while Next hides it,
        // which browsers report as an aria-hidden violation.
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        {routing.locales.map((item) => (
          <SelectItem key={item} value={item}>
            <LocaleFlag locale={item} />
            <span>{labels[item]}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
