"use client";

import { useId, useState, type ReactNode } from "react";
import {
  ArrowRightIcon,
  Building2Icon,
  ChevronDownIcon,
  FileTextIcon,
  HandCoinsIcon,
  HandshakeIcon,
  HomeIcon,
  KeyRoundIcon,
  MessagesSquareIcon,
  PercentIcon,
  ReceiptIcon,
  ScaleIcon,
  SearchIcon,
  SearchXIcon,
  StoreIcon,
  TrendingUpIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import { useLocale, useMessages, useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import {
  FAQ_TOPIC_KEYS,
  buildFaqTopics,
  faqSectionId,
  type FaqTopicKey,
} from "@/lib/faq/topics";
import { cn } from "@/lib/utils";

const TOPIC_ICONS: Record<FaqTopicKey, LucideIcon> = {
  renting: KeyRoundIcon,
  buying: HomeIcon,
  costs: ReceiptIcon,
  rentalTax: PercentIcon,
  selling: HandCoinsIcon,
  pinkBook: FileTextIcon,
  investment: TrendingUpIcon,
  owners: Building2Icon,
  commercial: StoreIcon,
  process: HandshakeIcon,
  legalSupport: ScaleIcon,
};

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

const answerLinkClass =
  "font-medium text-ink underline decoration-highlight decoration-2 underline-offset-4 transition-colors hover:text-highlight";

/** Case- and accent-insensitive so "da nang" still finds "Đà Nẵng". */
function fold(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/g, "d");
}

function FaqAnswer({ text }: { text: string }) {
  const locale = useLocale();
  const tokens = text.split(/(\[[^\]]+\]\([^)]+\))/g);

  return (
    <p className="leading-relaxed text-muted-foreground">
      {tokens.map((token, index): ReactNode => {
        const match = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);

        if (!match) {
          return token;
        }

        const [, label, rawHref] = match;

        if (!label || !rawHref) {
          return token;
        }

        const href = rawHref.startsWith("/") ? `/${locale}${rawHref}` : rawHref;

        return (
          <a key={`${href}-${index}`} href={href} className={answerLinkClass}>
            {label}
          </a>
        );
      })}
    </p>
  );
}

function HelpCard({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const t = useTranslations("faq.help");

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl bg-brand text-brand-foreground shadow-card",
        className,
      )}
    >
      <div className={cn("p-6", compact && "space-y-3 p-4")}>
        {!compact ? (
          <span className="inline-flex size-11 items-center justify-center rounded-full bg-brand-foreground/10">
            <MessagesSquareIcon aria-hidden="true" className="size-5" />
          </span>
        ) : null}
        <div className={cn("space-y-2", compact && "space-y-1.5")}>
          <p
            className={cn(
              "font-display text-xl font-semibold text-balance",
              compact && "text-base",
            )}
          >
            {t("title")}
          </p>
          <p
            className={cn(
              "text-sm leading-relaxed text-brand-foreground/80",
              compact && "text-[11px] leading-snug",
            )}
          >
            {t("description")}
          </p>
        </div>
        <Button
          asChild
          size={compact ? "default" : "lg"}
          className={cn(
            "w-full bg-brand-foreground text-ink hover:bg-brand-foreground/90",
            compact ? "min-h-9" : "min-h-11",
          )}
        >
          <Link href="/contact">
            {t("button")}
            <ArrowRightIcon aria-hidden="true" className="text-highlight" />
          </Link>
        </Button>
      </div>
      <div
        aria-hidden="true"
        className={cn("bg-highlight", compact ? "h-1" : "h-1.5")}
      />
    </div>
  );
}

export function FaqExplorer() {
  const t = useTranslations("faq");
  const messages = useMessages();
  const locale = useLocale();
  const searchId = useId();
  const [query, setQuery] = useState("");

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

  const totalMatches = FAQ_TOPIC_KEYS.reduce(
    (total, key) => total + matchesByTopic[key],
    0,
  );

  return (
    <div className="grid gap-10 lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start lg:gap-12 xl:gap-16">
      <aside className="min-w-0 space-y-4 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:max-h-[calc(100dvh-var(--header-h)-2rem)] lg:overflow-y-auto lg:overscroll-contain lg:pr-1 lg:pb-1">
        <nav
          aria-label={t("tocLabel")}
          className="overflow-hidden rounded-xl border border-border bg-card shadow-xs"
        >
          <p className="bg-brand px-4 py-3 font-display text-sm font-semibold text-brand-foreground">
            {t("categoriesLabel")}
          </p>
          <ol className="grid gap-0.5 p-1.5 sm:grid-cols-2 lg:grid-cols-1">
            {topics.map((topic) => {
              const Icon = TOPIC_ICONS[topic.key];

              return (
                <li key={topic.key}>
                  <a
                    href={`#${faqSectionId(topic.number, locale)}`}
                    className={cn(
                      "flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 py-1 text-left text-[13px] font-medium text-ink transition-colors hover:bg-muted lg:min-h-8 lg:py-0.5",
                      focusRing,
                    )}
                  >
                    <Icon
                      aria-hidden="true"
                      className="size-3.5 shrink-0 text-brand"
                    />
                    <span className="flex-1 leading-snug">
                      {topic.shortLabel}
                    </span>
                  </a>
                </li>
              );
            })}
          </ol>
        </nav>

        <HelpCard compact className="hidden lg:block" />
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

        <div className="mt-8 space-y-12">
          {totalMatches === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <SearchXIcon aria-hidden="true" className="size-6" />
              </span>
              <p className="mt-4 font-display text-xl font-semibold text-ink">
                {t("noResultsTitle", { query: trimmedQuery })}
              </p>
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
          ) : null}

          {topics.map((topic) => {
            const Icon = TOPIC_ICONS[topic.key];
            const topicMatches = matchesByTopic[topic.key];

            return (
              <section
                key={topic.key}
                id={faqSectionId(topic.number, locale)}
                aria-labelledby={`faq-${topic.key}-heading`}
                hidden={topicMatches === 0}
                className="scroll-mt-[calc(var(--header-h)+1.5rem)] space-y-5"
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

                <div className="space-y-3">
                  {topic.questions.map((item) => {
                    const matches =
                      !foldedQuery ||
                      fold(`${item.question} ${item.answer}`).includes(
                        foldedQuery,
                      );

                    return (
                      <details
                        key={item.key}
                        hidden={!matches}
                        className="group rounded-xl border border-border bg-card px-5 shadow-xs transition-colors open:border-brand/30 open:shadow-card hover:border-brand/30"
                      >
                        <summary
                          className={cn(
                            "flex cursor-pointer list-none items-start gap-3 py-5 [&::-webkit-details-marker]:hidden",
                            focusRing,
                          )}
                        >
                          <span className="mt-0.5 min-w-7 shrink-0 text-sm font-semibold text-brand tabular-nums">
                            {item.number}.
                          </span>
                          <h3 className="flex-1 text-base leading-snug font-semibold text-ink">
                            {item.question}
                          </h3>
                          <ChevronDownIcon
                            aria-hidden="true"
                            className="mt-0.5 size-5 shrink-0 text-muted-foreground transition-transform duration-200 [details[open]_&]:rotate-180"
                          />
                        </summary>
                        <div className="pb-5 pl-10 text-sm">
                          <FaqAnswer text={item.answer} />
                        </div>
                      </details>
                    );
                  })}
                </div>
              </section>
            );
          })}

          <aside
            aria-label={t("noticeLabel")}
            className="max-w-3xl border-t border-border/70 pt-6 text-[11px] leading-relaxed text-muted-foreground/80"
          >
            <p className="font-semibold tracking-wide uppercase">
              {t("noticeLabel")}
            </p>
            <ul className="mt-2 space-y-1.5 italic">
              <li>{t("notice.scope")}</li>
              <li>{t("notice.reviewed")}</li>
              <li>{t("notice.ownership")}</li>
            </ul>
          </aside>

          <HelpCard className="lg:hidden" />
        </div>
      </div>
    </div>
  );
}
