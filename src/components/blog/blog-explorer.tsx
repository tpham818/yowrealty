"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  Building2Icon,
  BuildingIcon,
  ChevronRightIcon,
  CompassIcon,
  HomeIcon,
  LayoutGridIcon,
  MailIcon,
  NewspaperIcon,
  ScaleIcon,
  SearchIcon,
  SearchXIcon,
  TrendingUpIcon,
  XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/i18n/routing";
import {
  BLOG_CATEGORIES,
  BLOG_CATEGORY_LABEL_KEYS,
  type BlogCategory,
} from "@/lib/data/blog-categories";
import { cn } from "@/lib/utils";
import type { BlogPostPreview } from "@/types/blog";

import { BlogCard } from "./blog-card";

const CATEGORY_ICONS = {
  travel: CompassIcon,
  market: TrendingUpIcon,
  urban: Building2Icon,
  living: HomeIcon,
  legal: ScaleIcon,
  news: NewspaperIcon,
  projects: BuildingIcon,
} satisfies Record<BlogCategory, typeof CompassIcon>;

type CategoryFilter = "all" | BlogCategory;
type SubscribeStatus = "idle" | "invalid" | "opened";

export interface BlogExplorerProps {
  posts: readonly BlogPostPreview[];
  locale: Locale;
  /** Inbox used by the mailto-based subscribe form. */
  subscribeEmail: string;
}

/**
 * Client-side blog index. Posts are static, so search and category filtering
 * happen instantly in the browser; the server still renders the complete list
 * for crawlers and no-JavaScript visitors.
 */
export function BlogExplorer({
  posts,
  locale,
  subscribeEmail,
}: BlogExplorerProps) {
  const t = useTranslations("blog");
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");
  const [subscriberEmail, setSubscriberEmail] = useState("");
  const [subscribeStatus, setSubscribeStatus] =
    useState<SubscribeStatus>("idle");

  const counts = useMemo(() => {
    const result = {
      travel: 0,
      market: 0,
      urban: 0,
      living: 0,
      legal: 0,
      news: 0,
      projects: 0,
    } satisfies Record<BlogCategory, number>;

    for (const post of posts) {
      result[post.category] += 1;
    }

    return result;
  }, [posts]);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredPosts = useMemo(
    () =>
      posts.filter((post) => {
        if (activeCategory !== "all" && post.category !== activeCategory) {
          return false;
        }

        if (!normalizedQuery) {
          return true;
        }

        return [
          post.title[locale],
          post.excerpt[locale],
          t(BLOG_CATEGORY_LABEL_KEYS[post.category]),
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalizedQuery);
      }),
    [activeCategory, locale, normalizedQuery, posts, t],
  );

  function resetFilters() {
    setQuery("");
    setActiveCategory("all");
  }

  function handleSubscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const email = subscriberEmail.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setSubscribeStatus("invalid");
      return;
    }

    const subject = encodeURIComponent(t("subscribe.subject"));
    const body = encodeURIComponent(t("subscribe.body", { email }));

    window.location.href = `mailto:${subscribeEmail}?subject=${subject}&body=${body}`;
    setSubscribeStatus("opened");
  }

  const filters: {
    key: CategoryFilter;
    label: string;
    Icon: typeof LayoutGridIcon;
  }[] = [
    {
      key: "all",
      label: t("categories.all"),
      Icon: LayoutGridIcon,
    },
    ...BLOG_CATEGORIES.map((category) => ({
      key: category,
      label: t(BLOG_CATEGORY_LABEL_KEYS[category]),
      Icon: CATEGORY_ICONS[category],
    })),
  ];

  return (
    <div className="grid gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 lg:col-start-1 lg:row-start-1">
        <div
          role="group"
          aria-label={t("filters.label")}
          className="flex flex-wrap gap-2"
        >
          {filters.map(({ key, label, Icon }) => {
            const active = activeCategory === key;

            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveCategory(key)}
                className={cn(
                  "inline-flex h-9 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none",
                  active
                    ? "border-brand bg-brand text-brand-foreground"
                    : "border-border bg-card text-ink hover:bg-muted",
                )}
              >
                <Icon aria-hidden="true" className="size-4" />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="lg:col-start-2 lg:row-start-1">
        <div role="search" className="relative">
          <label htmlFor="blog-search" className="sr-only">
            {t("search.label")}
          </label>
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="blog-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("search.placeholder")}
            autoComplete="off"
            className="h-11 rounded-full border-input bg-card pr-10 pl-9 [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={t("search.clear")}
              className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <XIcon aria-hidden="true" className="size-4" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="min-w-0 lg:col-start-1 lg:row-start-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p
            aria-live="polite"
            className="text-sm text-muted-foreground tabular-nums"
          >
            {t("results.count", { count: filteredPosts.length })}
          </p>

          {activeCategory !== "all" || query ? (
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-sm text-sm font-semibold text-ink underline decoration-highlight decoration-2 underline-offset-4 transition-colors hover:text-highlight focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              {t("results.clear")}
            </button>
          ) : null}
        </div>

        {filteredPosts.length > 0 ? (
          <ul className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {filteredPosts.map((post) => (
              <li key={post.slug} className="min-w-0">
                <BlogCard post={post} locale={locale} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-4 flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-card px-6 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <SearchXIcon aria-hidden="true" className="size-6" />
            </span>
            <h2 className="font-display text-xl font-semibold text-ink">
              {t("results.emptyTitle")}
            </h2>
            <p className="max-w-sm text-sm text-muted-foreground">
              {t("results.emptyDescription")}
            </p>
            <Button type="button" variant="outline" onClick={resetFilters}>
              {t("results.clear")}
            </Button>
          </div>
        )}
      </div>

      <aside className="space-y-6 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:col-start-2 lg:row-start-2 lg:self-start">
        <section
          aria-labelledby="blog-categories-heading"
          className="overflow-hidden rounded-xl border border-border bg-card"
        >
          <div className="border-b border-border bg-muted/60 px-4 py-3">
            <h2
              id="blog-categories-heading"
              className="font-display text-base font-semibold text-ink"
            >
              {t("categories.title")}
            </h2>
          </div>

          <ul className="divide-y divide-border">
            <li>
              <button
                type="button"
                aria-pressed={activeCategory === "all"}
                onClick={() => setActiveCategory("all")}
                className={cn(
                  "flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
                  activeCategory === "all"
                    ? "bg-accent font-semibold text-accent-foreground"
                    : "text-ink hover:bg-muted",
                )}
              >
                <span>{t("categories.all")}</span>
                <span className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                  {posts.length}
                  <ChevronRightIcon aria-hidden="true" className="size-4" />
                </span>
              </button>
            </li>

            {BLOG_CATEGORIES.map((category) => {
              const active = activeCategory === category;
              const Icon = CATEGORY_ICONS[category];

              return (
                <li key={category}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActiveCategory(category)}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
                      active
                        ? "bg-accent font-semibold text-accent-foreground"
                        : "text-ink hover:bg-muted",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted-foreground"
                      />
                      <span>{t(BLOG_CATEGORY_LABEL_KEYS[category])}</span>
                    </span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                      {counts[category]}
                      <ChevronRightIcon aria-hidden="true" className="size-4" />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="rounded-xl bg-brand p-5 text-brand-foreground sm:p-6">
          <span
            aria-hidden="true"
            className="flex size-10 items-center justify-center rounded-full bg-brand-foreground/10"
          >
            <MailIcon className="size-5" />
          </span>

          <h2 className="mt-4 font-display text-lg font-semibold">
            {t("subscribe.title")}
          </h2>
          <p className="mt-1 text-sm text-brand-foreground/80">
            {t("subscribe.description")}
          </p>

          <form
            onSubmit={handleSubscribe}
            noValidate
            className="mt-4 space-y-2"
          >
            <label htmlFor="blog-subscribe-email" className="sr-only">
              {t("subscribe.emailLabel")}
            </label>
            <Input
              id="blog-subscribe-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={subscriberEmail}
              onChange={(event) => {
                setSubscriberEmail(event.target.value);

                if (subscribeStatus !== "idle") {
                  setSubscribeStatus("idle");
                }
              }}
              placeholder={t("subscribe.placeholder")}
              aria-invalid={subscribeStatus === "invalid"}
              aria-describedby="blog-subscribe-message"
              className="h-10 border-transparent bg-card text-ink placeholder:text-muted-foreground"
            />
            <Button
              type="submit"
              className="h-10 w-full bg-brand-foreground font-semibold text-brand hover:bg-brand-foreground/90"
            >
              {t("subscribe.button")}
            </Button>
          </form>

          <p
            id="blog-subscribe-message"
            role={
              subscribeStatus === "invalid"
                ? "alert"
                : subscribeStatus === "opened"
                  ? "status"
                  : undefined
            }
            className={cn(
              "mt-2 text-xs",
              subscribeStatus === "invalid"
                ? "font-medium text-brand-foreground"
                : "text-brand-foreground/70",
            )}
          >
            {subscribeStatus === "invalid"
              ? t("subscribe.invalid")
              : subscribeStatus === "opened"
                ? t("subscribe.opened")
                : t("subscribe.note")}
          </p>
        </section>
      </aside>
    </div>
  );
}
