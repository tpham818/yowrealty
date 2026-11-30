"use client";

import { useId, useState, type FormEvent } from "react";
import { MapPinIcon, SearchIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRouter } from "@/i18n/navigation";

type SearchMode = "buy" | "rent";

/**
 * Landing-page search. Submitting navigates to the matching results route and
 * keeps the locale through next-intl's router. The plain `action` keeps the
 * form usable without JavaScript.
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
      <Tabs
        value={mode}
        onValueChange={(value) => setMode(value as SearchMode)}
        className="gap-3"
      >
        <TabsList
          aria-label={t("modeLabel")}
          className="w-full justify-stretch rounded-lg bg-muted p-1 sm:w-fit"
        >
          <TabsTrigger value="buy" className="flex-1 px-4 sm:flex-none">
            {t("tabs.buy")}
          </TabsTrigger>
          <TabsTrigger value="rent" className="flex-1 px-4 sm:flex-none">
            {t("tabs.rent")}
          </TabsTrigger>
        </TabsList>
      </Tabs>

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
