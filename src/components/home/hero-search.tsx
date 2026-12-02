"use client";

import { useId, useState, type FormEvent } from "react";
import { MapPinIcon, SearchIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type SearchMode = "buy" | "rent";

const MODE_TAB =
  "inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center rounded-md border border-transparent px-4 py-1 text-sm font-medium whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring sm:flex-none";

/**
 * Landing-page search. Submitting navigates to the matching results route and
 * keeps the locale through next-intl's router. The plain `action` keeps the
 * form usable without JavaScript.
 *
 * The buy/rent control is a pressed-button group rather than ARIA tabs: it
 * switches the form target in place and has no tabpanel to point at.
 */
export function HeroSearch() {
  const t = useTranslations("home.search");
  const locale = useLocale();
  const router = useRouter();
  const inputId = useId();
  const [mode, setMode] = useState<SearchMode>("buy");
  const [query, setQuery] = useState("");

  const placeholder =
    mode === "buy" ? t("placeholder.buy") : t("placeholder.rent");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const params = new URLSearchParams();
    const trimmed = query.trim();

    if (trimmed) {
      params.set("q", trimmed);
    }

    const search = params.toString();
    router.push(`/${mode}${search ? `?${search}` : ""}`);
  }

  return (
    <div className="w-full max-w-[640px] rounded-xl bg-card p-4 text-card-foreground shadow-lg sm:p-5">
      <div
        role="group"
        aria-label={t("modeLabel")}
        className="inline-flex h-9 w-full items-center justify-center gap-1 rounded-lg bg-muted p-1 text-muted-foreground sm:w-fit"
      >
        {(["buy", "rent"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            onClick={() => setMode(value)}
            className={cn(
              MODE_TAB,
              mode === value
                ? "border-border bg-background text-foreground shadow-sm"
                : "text-foreground/70 hover:text-foreground",
            )}
          >
            {t(`tabs.${value}`)}
          </button>
        ))}
      </div>

      <form
        action={`/${locale}/${mode}`}
        method="get"
        onSubmit={handleSubmit}
        className="mt-3 flex flex-col gap-2 sm:flex-row"
      >
        <div className="relative min-w-0 flex-1">
          <Label htmlFor={inputId} className="sr-only">
            {t("label")}
          </Label>
          <MapPinIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id={inputId}
            name="q"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={placeholder}
            autoComplete="off"
            className="h-11 pl-9"
          />
        </div>
        <Button type="submit" size="lg" className="h-11 shrink-0">
          <SearchIcon aria-hidden="true" />
          {t("submit")}
        </Button>
      </form>
    </div>
  );
}
