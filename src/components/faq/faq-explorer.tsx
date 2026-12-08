"use client";

import { useId, useState } from "react";
import {
  ArrowRightIcon,
  HomeIcon,
  KeyRoundIcon,
  MessagesSquareIcon,
  ScaleIcon,
  SearchIcon,
  SearchXIcon,
  SunIcon,
  TrendingUpIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import { useMessages, useTranslations } from "next-intl";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import {
  FAQ_TOPIC_KEYS,
  buildFaqTopics,
  type FaqTopicKey,
} from "@/lib/faq/topics";
import { cn } from "@/lib/utils";

const TOPIC_ICONS: Record<FaqTopicKey, LucideIcon> = {
  buying: HomeIcon,
  renting: KeyRoundIcon,
  legal: ScaleIcon,
  investment: TrendingUpIcon,
  living: SunIcon,
};

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

/** Case- and accent-insensitive so "da nang" still finds "Đà Nẵng". */
function fold(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/g, "d");
}

function HelpCard({ className }: { className?: string }) {
  const t = useTranslations("faq.help");

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl bg-brand text-brand-foreground shadow-card",
        className,
      )}
    >
      <div className="space-y-4 p-6">
        <span className="inline-flex size-11 items-center justify-center rounded-full bg-brand-foreground/10">
          <MessagesSquareIcon aria-hidden="true" className="size-5" />
        </span>
        <div className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-balance">
            {t("title")}
          </h2>
          <p className="text-sm leading-relaxed text-brand-foreground/80">
            {t("description")}
          </p>
        </div>
        <Button
          asChild
          size="lg"
          className="min-h-11 w-full bg-brand-foreground text-ink hover:bg-brand-foreground/90"
        >
          <Link href="/contact">
            {t("button")}
            <ArrowRightIcon aria-hidden="true" className="text-highlight" />
          </Link>
        </Button>
      </div>
      <div aria-hidden="true" className="h-1.5 bg-highlight" />
    </div>
  );
}

export function FaqExplorer() {
  const t = useTranslations("faq");
  const messages = useMessages();
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [activeTopic, setActiveTopic] = useState<FaqTopicKey>("buying");

  const topics = buildFaqTopics(messages.faq.categories);

  const trimmedQuery = query.trim();
  const foldedQuery = fold(trimmedQuery);

  const matchesByTopic = topics.reduce(
    (counts, topic) => {
      counts[topic.key] = foldedQuery
        ? topic.questions.filter((item) =>
            fold(`${item.question} ${item.answer}`).includes(foldedQuery),
          ).length
        : topic.questions.length;

      return counts;
    },
    {} as Record<FaqTopicKey, number>,
  );

  const visibleTopics = foldedQuery
    ? topics
        .map((topic) => ({
          ...topic,
          questions: topic.questions.filter((item) =>
            fold(`${item.question} ${item.answer}`).includes(foldedQuery),
          ),
        }))
        .filter((topic) => topic.questions.length > 0)
    : topics.filter((topic) => topic.key === activeTopic);

  const totalMatches = FAQ_TOPIC_KEYS.reduce(
    (total, key) => total + matchesByTopic[key],
    0,
  );

  function selectTopic(key: FaqTopicKey) {
    setActiveTopic(key);
    setQuery("");
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start lg:gap-12 xl:gap-16">
      <aside className="min-w-0 space-y-4 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
        <nav
          aria-label={t("categoriesLabel")}
          className="-mx-4 min-w-0 overflow-x-auto px-4 pb-1 lg:hidden"
        >
          <div className="flex w-max gap-2">
            {topics.map((topic) => {
              const Icon = TOPIC_ICONS[topic.key];
              const active = !foldedQuery && topic.key === activeTopic;

              return (
                <button
                  key={topic.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectTopic(topic.key)}
                  className={cn(
                    "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors",
                    focusRing,
                    active
                      ? "border-brand bg-brand text-brand-foreground"
                      : "border-border bg-card text-ink hover:bg-muted",
                  )}
                >
                  <Icon
                    aria-hidden="true"
                    className={cn(
                      "size-4 shrink-0",
                      active ? "text-highlight" : "text-muted-foreground",
                    )}
                  />
                  {topic.label}
                </button>
              );
            })}
          </div>
        </nav>

        <div className="hidden overflow-hidden rounded-xl border border-border bg-card shadow-xs lg:block">
          <h2 className="bg-brand px-5 py-4 font-display text-base font-semibold text-brand-foreground">
            {t("categoriesLabel")}
          </h2>
          <nav aria-label={t("categoriesLabel")} className="space-y-1 p-2">
            {topics.map((topic) => {
              const Icon = TOPIC_ICONS[topic.key];
              const active = !foldedQuery && topic.key === activeTopic;

              return (
                <button
                  key={topic.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectTopic(topic.key)}
                  className={cn(
                    "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors",
                    focusRing,
                    active
                      ? "bg-accent text-accent-foreground"
                      : "text-ink hover:bg-muted",
                  )}
                >
                  <Icon
                    aria-hidden="true"
                    className={cn(
                      "size-4 shrink-0",
                      active ? "text-highlight" : "text-muted-foreground",
                    )}
                  />
                  <span className="flex-1">{topic.label}</span>
                  <span
                    className={cn(
                      "text-xs tabular-nums",
                      active
                        ? "text-accent-foreground/70"
                        : "text-muted-foreground",
                    )}
                  >
                    {matchesByTopic[topic.key]}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        <HelpCard className="hidden lg:block" />
      </aside>

      <div className="min-w-0">
        <div className="space-y-2">
          <label htmlFor={searchId} className="sr-only">
            {t("searchLabel")}
          </label>
          <div className="relative">
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id={searchId}
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("searchPlaceholder")}
              autoComplete="off"
              spellCheck={false}
              className="h-12 rounded-xl border-border bg-card pr-12 pl-12 text-base shadow-xs"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t("clearSearch")}
                className={cn(
                  "absolute top-1/2 right-3 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-ink",
                  focusRing,
                )}
              >
                <XIcon aria-hidden="true" className="size-4" />
              </button>
            ) : null}
          </div>
          <p
            role="status"
            aria-live="polite"
            className={cn(
              "min-h-5 text-sm text-muted-foreground",
              !foldedQuery && "sr-only",
            )}
          >
            {foldedQuery
              ? t("matchCount", {
                  count: totalMatches,
                  query: trimmedQuery,
                })
              : null}
          </p>
        </div>

        {visibleTopics.length > 0 ? (
          <div className="mt-8 space-y-10">
            {visibleTopics.map((topic) => {
              const Icon = TOPIC_ICONS[topic.key];

              return (
                <section
                  key={topic.key}
                  aria-labelledby={`faq-${topic.key}-heading`}
                  className="space-y-5"
                >
                  <div className="flex items-start gap-4">
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent text-brand">
                      <Icon aria-hidden="true" className="size-6" />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <h2
                        id={`faq-${topic.key}-heading`}
                        className="font-display text-2xl font-semibold text-ink"
                      >
                        {topic.label}
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        {topic.description}
                      </p>
                    </div>
                  </div>

                  <Accordion
                    key={`${topic.key}-${foldedQuery}`}
                    type="single"
                    collapsible
                    className="space-y-3"
                  >
                    {topic.questions.map((item) => (
                      <AccordionItem
                        key={item.key}
                        value={`${topic.key}.${item.key}`}
                        className="rounded-xl border border-border bg-card px-5 shadow-xs transition-colors last:border-b hover:border-brand/30 data-[state=open]:border-brand/30 data-[state=open]:shadow-card"
                      >
                        <AccordionTrigger>{item.question}</AccordionTrigger>
                        <AccordionContent className="max-w-prose leading-relaxed text-muted-foreground">
                          {item.answer}
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </section>
              );
            })}

            <p className="max-w-prose text-xs leading-relaxed text-muted-foreground">
              {t("disclaimer")}
            </p>
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <SearchXIcon aria-hidden="true" className="size-6" />
            </span>
            <h2 className="mt-4 font-display text-xl font-semibold text-ink">
              {t("noResultsTitle", { query: trimmedQuery })}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              {t("noResultsBody")}
            </p>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setQuery("")}
              className="mt-6 min-h-11"
            >
              {t("clearSearch")}
            </Button>
          </div>
        )}

        <HelpCard className="mt-10 lg:hidden" />
      </div>
    </div>
  );
}
