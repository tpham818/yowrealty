"use client";

import { useActionState, useMemo, useRef, useState } from "react";
import {
  Building2Icon,
  BuildingIcon,
  ChevronLeftIcon,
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

import { subscribeToBlog } from "@/app/[locale]/blog/actions";
import {
  TurnstileWidget,
  type TurnstileWidgetHandle,
} from "@/components/contact/turnstile-widget";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/i18n/routing";
import { isValidSubscriberEmail } from "@/lib/blog/email";
import type {
  SubscribeActionState,
  SubscribeFailureCode,
} from "@/lib/blog/subscribe-types";
import {
  TURNSTILE_BLOG_SUBSCRIBE_ACTION,
  getTurnstileSiteKey,
} from "@/lib/contact/config";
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
type PageItem = number | "ellipsis-start" | "ellipsis-end";

/**
 * Twelve cards fill four full rows on the widest grid and keep the page short
 * enough that pagination stays within easy reach.
 */
const POSTS_PER_PAGE = 12;

const PAGE_BUTTON_CLASSES =
  "inline-flex h-9 min-w-9 items-center justify-center rounded-full border px-3 text-sm font-medium tabular-nums transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40";

/** Numbered pages with a compact ellipsis window around the current page. */
function getPageItems(current: number, total: number): PageItem[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  const start = Math.max(2, Math.min(current - 1, total - 3));
  const end = Math.min(total - 1, Math.max(current + 1, 4));
  const items: PageItem[] = [1];

  if (start > 2) {
    items.push("ellipsis-start");
  }

  for (let page = start; page <= end; page += 1) {
    items.push(page);
  }

  if (end < total - 1) {
    items.push("ellipsis-end");
  }

  items.push(total);

  return items;
}

export interface BlogExplorerProps {
  posts: readonly BlogPostPreview[];
  locale: Locale;
}

/**
 * Client-side blog index. Posts are static, so search, category filtering and
 * pagination happen instantly in the browser.
 */
export function BlogExplorer({ posts, locale }: BlogExplorerProps) {
  const t = useTranslations("blog");
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");
  const [page, setPage] = useState(1);
  const [subscriberEmail, setSubscriberEmail] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [subscribeState, subscribeAction, subscribePending] = useActionState<
    SubscribeActionState,
    FormData
  >(async (previousState, formData) => {
    const result = await subscribeToBlog(previousState, formData);

    // Tokens are single use: refresh the widget after every attempt and
    // clear the field once the address has been stored.
    turnstileRef.current?.reset();
    setTurnstileToken("");

    if (result.ok) {
      setSubscriberEmail("");
    }

    return result;
  }, null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const turnstileRef = useRef<TurnstileWidgetHandle | null>(null);
  const siteKey = getTurnstileSiteKey();
  const captchaAvailable = siteKey.length > 0;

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

  const totalPages = Math.max(
    1,
    Math.ceil(filteredPosts.length / POSTS_PER_PAGE),
  );
  const currentPage = Math.min(page, totalPages);
  const visiblePosts = filteredPosts.slice(
    (currentPage - 1) * POSTS_PER_PAGE,
    currentPage * POSTS_PER_PAGE,
  );
  const pageItems = getPageItems(currentPage, totalPages);

  function goToPage(nextPage: number) {
    setPage(nextPage);

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    resultsRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  }

  function resetFilters() {
    setQuery("");
    setActiveCategory("all");
    setPage(1);
  }

  const emailLooksInvalid =
    subscriberEmail.trim().length > 0 &&
    !isValidSubscriberEmail(subscriberEmail);
  const subscribeFailureMessages: Record<SubscribeFailureCode, string> = {
    invalid: t("subscribe.invalid"),
    rate: t("subscribe.rate"),
    captcha: t("subscribe.captcha"),
    error: t("subscribe.error"),
  };
  const subscribeMessage = subscribeState
    ? subscribeState.ok
      ? t(
          subscribeState.code === "already"
            ? "subscribe.already"
            : "subscribe.success",
        )
      : subscribeFailureMessages[subscribeState.code]
    : t("subscribe.note");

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
    <div className="grid gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_20rem]">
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
                onClick={() => {
                  setActiveCategory(key);
                  setPage(1);
                }}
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
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder={t("search.placeholder")}
            autoComplete="off"
            className="h-11 rounded-full border-input bg-card pr-10 pl-9 [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setPage(1);
              }}
              aria-label={t("search.clear")}
              className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <XIcon aria-hidden="true" className="size-4" />
            </button>
          ) : null}
        </div>
      </div>

      <div
        ref={resultsRef}
        className="min-w-0 scroll-mt-[calc(var(--header-h)+1.5rem)] lg:col-start-1 lg:row-start-2"
      >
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

        {visiblePosts.length > 0 ? (
          <ul className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {visiblePosts.map((post) => (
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

        {totalPages > 1 ? (
          <nav
            aria-label={t("pagination.label")}
            className="mt-8 flex flex-wrap items-center justify-center gap-2 border-t border-border pt-6 sm:justify-between"
          >
            <button
              type="button"
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage === 1}
              className={cn(
                PAGE_BUTTON_CLASSES,
                "gap-1 border-border bg-card text-ink hover:bg-muted",
              )}
            >
              <ChevronLeftIcon aria-hidden="true" className="size-4" />
              {t("pagination.previous")}
            </button>

            <div className="flex flex-wrap items-center justify-center gap-1">
              {pageItems.map((item) =>
                typeof item === "number" ? (
                  <button
                    key={item}
                    type="button"
                    onClick={() => goToPage(item)}
                    aria-current={item === currentPage ? "page" : undefined}
                    aria-label={t("pagination.page", { page: item })}
                    className={cn(
                      PAGE_BUTTON_CLASSES,
                      item === currentPage
                        ? "border-brand bg-brand text-brand-foreground"
                        : "border-border bg-card text-ink hover:bg-muted",
                    )}
                  >
                    {item}
                  </button>
                ) : (
                  <span
                    key={item}
                    aria-hidden="true"
                    className="px-1 text-sm text-muted-foreground"
                  >
                    …
                  </span>
                ),
              )}
            </div>

            <button
              type="button"
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage === totalPages}
              className={cn(
                PAGE_BUTTON_CLASSES,
                "gap-1 border-border bg-card text-ink hover:bg-muted",
              )}
            >
              {t("pagination.next")}
              <ChevronRightIcon aria-hidden="true" className="size-4" />
            </button>

            <p className="sr-only" aria-live="polite">
              {t("pagination.pageOf", {
                page: currentPage,
                totalPages,
              })}
            </p>
          </nav>
        ) : null}
      </div>

      <aside className="space-y-6 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:col-start-2 lg:row-start-2 lg:self-start">
        <section className="rounded-xl bg-brand p-4 text-brand-foreground sm:p-5">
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

          <form action={subscribeAction} noValidate className="mt-4 space-y-2">
            <label htmlFor="blog-subscribe-email" className="sr-only">
              {t("subscribe.emailLabel")}
            </label>
            <Input
              id="blog-subscribe-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={subscriberEmail}
              onChange={(event) => setSubscriberEmail(event.target.value)}
              placeholder={t("subscribe.placeholder")}
              aria-invalid={emailLooksInvalid}
              aria-describedby="blog-subscribe-message"
              className="h-10 border-transparent bg-card text-ink placeholder:text-muted-foreground"
            />
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="turnstileToken" value={turnstileToken} />
            <div className="sr-only" aria-hidden="true">
              <label htmlFor="blog-subscribe-website">Website</label>
              <input
                id="blog-subscribe-website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
              />
            </div>
            {captchaAvailable ? (
              <TurnstileWidget
                ref={turnstileRef}
                siteKey={siteKey}
                language={locale}
                action={TURNSTILE_BLOG_SUBSCRIBE_ACTION}
                size="flexible"
                appearance="interaction-only"
                onSuccess={setTurnstileToken}
                onExpire={() => setTurnstileToken("")}
                onError={() => setTurnstileToken("")}
              />
            ) : (
              <p role="alert" className="text-xs text-brand-foreground">
                {t("subscribe.unavailable")}
              </p>
            )}
            <Button
              type="submit"
              disabled={subscribePending || !captchaAvailable}
              className="h-10 w-full bg-brand-foreground font-semibold text-brand hover:bg-brand-foreground/90"
            >
              {subscribePending
                ? t("subscribe.submitting")
                : t("subscribe.button")}
            </Button>
          </form>

          <p
            id="blog-subscribe-message"
            role={
              subscribeState?.ok === false
                ? "alert"
                : subscribeState?.ok
                  ? "status"
                  : undefined
            }
            className={cn(
              "mt-2 text-xs",
              subscribeState
                ? "font-medium text-brand-foreground"
                : "text-brand-foreground/70",
            )}
          >
            {subscribeMessage}
          </p>
        </section>
      </aside>
    </div>
  );
}
