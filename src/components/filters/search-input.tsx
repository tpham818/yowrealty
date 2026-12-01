"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { SearchIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const DEBOUNCE_MS = 300;

export interface SearchInputProps {
  value?: string;
  onChange: (query: string | null) => void;
  className?: string;
}

/**
 * Debounced free-text search. The input owns a local draft so typing stays
 * responsive; the URL is updated once 300ms after the last keystroke. Enter
 * commits immediately, and URL changes (back/forward) re-sync the draft.
 */
export function SearchInput({ value, onChange, className }: SearchInputProps) {
  const t = useTranslations("filters.search");
  const urlValue = value ?? "";
  const [query, setQuery] = useState(urlValue);
  const [committed, setCommitted] = useState(urlValue);
  const [lastUrlValue, setLastUrlValue] = useState(urlValue);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Adjust draft state during render when the URL changes externally
  // (back/forward). Our own commits already match `committed`, so a late URL
  // update cannot clobber newer keystrokes.
  if (urlValue !== lastUrlValue) {
    setLastUrlValue(urlValue);

    if (urlValue !== committed) {
      setCommitted(urlValue);
      setQuery(urlValue);
    }
  }

  useEffect(() => {
    const trimmed = query.trim();

    if (trimmed === committed) {
      return;
    }

    const timer = window.setTimeout(() => {
      setCommitted(trimmed);
      onChangeRef.current(trimmed || null);
    }, DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [committed, query]);

  function commit() {
    const trimmed = query.trim();

    if (trimmed === committed) {
      return;
    }

    setCommitted(trimmed);
    onChangeRef.current(trimmed || null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    commit();
  }

  function clear() {
    setQuery("");
    setCommitted("");
    onChangeRef.current(null);
  }

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className={cn(
        "relative w-[220px] shrink-0 sm:w-[280px] lg:w-[340px]",
        className,
      )}
    >
      <SearchIcon
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t("placeholder")}
        aria-label={t("label")}
        autoComplete="off"
        className={cn(
          // The custom clear button below replaces WebKit's native search X.
          "h-10 rounded-full border-input bg-card pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden",
          query ? "border-brand" : undefined,
        )}
      />
      {query ? (
        <button
          type="button"
          onClick={clear}
          aria-label={t("clear")}
          className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <XIcon aria-hidden="true" className="size-4" />
        </button>
      ) : null}
    </form>
  );
}
