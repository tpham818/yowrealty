/**
 * Playwright group fetcher (YOW-0026).
 *
 * Facebook has no usable API for other people's group posts, so this runs a
 * real Chromium session from the operator's Mac. The selectors are best-effort
 * and are the one part that must be validated with a manual login run.
 */
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";

import { SCRAPER_DEFAULTS } from "../../src/lib/scraper/config";
import type { ScrapeSource } from "../../src/lib/scraper/sources";
import type { FetchedPost } from "../../src/lib/scraper/types";

export const STORAGE_STATE_PATH = ".data/scraper/storage-state.json";

export const SCRAPER_USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0 Safari/537.36";

export class ScraperBlockedError extends Error {
  constructor(
    public readonly status: "login_required" | "checkpoint",
    message: string,
  ) {
    super(message);
    this.name = "ScraperBlockedError";
  }
}

export interface FetchOptions {
  source: ScrapeSource;
  isKnown: (externalPostId: string) => boolean;
  maxAgeDays?: number;
  maxPosts?: number;
  timeBudgetMs?: number;
  headless?: boolean;
  storageStatePath?: string;
  /** Backlog run: do not stop at the first known-post streak. */
  ignoreKnownStreak?: boolean;
}

export interface FetchResult {
  posts: FetchedPost[];
  stopReason: string;
  partial: boolean;
  scanned: number;
}

interface RawPost {
  postId: string | null;
  url: string | null;
  text: string;
  authorName: string;
  authorHref: string | null;
  postedAtIso: string | null;
  relativeTime: string | null;
  imageUrls: string[];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function jitter(min: number, max: number): number {
  return Math.floor(min + Math.random() * (max - min));
}

function parseRelativeTime(value: string | null): Date | null {
  if (!value) return null;

  const vi = value.match(
    /(\d+)\s*(phút|giờ|ngày|tuần|tháng)\s*trước/iu,
  );
  if (vi?.[1] && vi[2]) {
    const amount = Number(vi[1]);
    const unit = vi[2].toLowerCase();
    const ms =
      unit === "phút"
        ? 60_000
        : unit === "giờ"
          ? 3_600_000
          : unit === "ngày"
            ? 86_400_000
            : unit === "tuần"
              ? 604_800_000
              : 2_592_000_000;
    return new Date(Date.now() - amount * ms);
  }

  const en = value.match(
    /(\d+)\s*(minute|hour|day|week|month)s?\s+ago/iu,
  );
  if (en?.[1] && en[2]) {
    const amount = Number(en[1]);
    const unit = en[2].toLowerCase();
    const ms =
      unit === "minute"
        ? 60_000
        : unit === "hour"
          ? 3_600_000
          : unit === "day"
            ? 86_400_000
            : unit === "week"
              ? 604_800_000
              : 2_592_000_000;
    return new Date(Date.now() - amount * ms);
  }

  return null;
}

function postedAtFromRaw(raw: RawPost): Date | null {
  if (raw.postedAtIso) {
    const parsed = new Date(raw.postedAtIso);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }

  return parseRelativeTime(raw.relativeTime);
}

function authorIdFromHref(href: string | null): string | null {
  if (!href) return null;
  try {
    const url = new URL(href);
    const id = url.searchParams.get("id");
    if (id) return id;
    const path = url.pathname.replace(/^\/+|\/+$/g, "");
    return path || null;
  } catch {
    return null;
  }
}

async function collectRawPosts(page: Page): Promise<RawPost[]> {
  return page.evaluate(() => {
    const articles = Array.from(
      document.querySelectorAll<HTMLElement>('[role="article"]'),
    );

    return articles.map((article) => {
      const links = Array.from(
        article.querySelectorAll<HTMLAnchorElement>("a[href]"),
      );
      const postLink = links.find((link) =>
        /\/posts\/\d+|\/permalink\/\d+|story_fbid=\d+/.test(link.href),
      );
      const postId =
        postLink?.href.match(/(?:posts|permalink)\/(\d+)/)?.[1] ??
        postLink?.href.match(/story_fbid=(\d+)/)?.[1] ??
        null;

      const authorLink = links.find((link) => {
        const href = link.href;
        if (
          /\/groups\/|\/posts\/|\/permalink\/|story_fbid|photo|reel|watch/.test(
            href,
          )
        ) {
          return false;
        }
        return (
          /profile\.php\?id=|\/user\//.test(href) ||
          /^https:\/\/www\.facebook\.com\/[^/?#]+\/?$/.test(href)
        );
      });

      const time = article.querySelector<HTMLTimeElement>(
        'time[datetime], time[data-utime]',
      );
      const abbr = article.querySelector<HTMLElement>("abbr[data-utime]");
      const ariaLabel = links
        .map((link) => link.getAttribute("aria-label"))
        .find((value) => value && /\d/.test(value));

      let postedAtIso = time?.getAttribute("datetime") ?? null;
      if (!postedAtIso && abbr?.getAttribute("data-utime")) {
        const seconds = Number(abbr.getAttribute("data-utime"));
        if (Number.isFinite(seconds)) {
          postedAtIso = new Date(seconds * 1_000).toISOString();
        }
      }
      if (!postedAtIso && ariaLabel) {
        const parsed = Date.parse(ariaLabel);
        if (Number.isFinite(parsed)) postedAtIso = new Date(parsed).toISOString();
      }

      const relativeTime =
        article.innerText.match(
          /\d+\s*(?:phút|giờ|ngày|tuần|tháng)\s*trước|\d+\s*(?:minute|hour|day|week|month)s?\s+ago/iu,
        )?.[0] ?? null;

      const imageUrls = [
        ...new Set(
          Array.from(article.querySelectorAll<HTMLImageElement>("img"))
            .filter(
              (image) =>
                /scontent/.test(image.src) &&
                image.naturalWidth >= 200 &&
                image.naturalHeight >= 200,
            )
            .map((image) => image.src),
        ),
      ].slice(0, 10);

      const message = article
        .querySelector<HTMLElement>('[data-ad-preview="message"]')
        ?.innerText?.trim();
      const text = (message && message.length > 20 ? message : article.innerText)
        .trim()
        .slice(0, 12_000);

      return {
        postId,
        url: postLink?.href ?? null,
        text,
        authorName:
          authorLink?.innerText.trim() ||
          article.querySelector("strong")?.textContent?.trim() ||
          "Unknown",
        authorHref: authorLink?.href ?? null,
        postedAtIso,
        relativeTime,
        imageUrls,
      };
    });
  });
}

async function detectBlock(page: Page): Promise<void> {
  const url = page.url().toLowerCase();
  const body = (
    await page.evaluate(() => document.body.innerText.slice(0, 8_000))
  ).toLowerCase();

  if (
    /\/checkpoint|\/two_step|\/recover|\/suspended/.test(url) ||
    body.includes("confirm your identity") ||
    body.includes("we detected unusual activity") ||
    body.includes("we've detected unusual activity")
  ) {
    throw new ScraperBlockedError(
      "checkpoint",
      "Facebook showed an identity/security checkpoint.",
    );
  }

  if (
    /\/login|login\.php/.test(url) ||
    body.includes("log in to facebook") ||
    body.includes("you must log in")
  ) {
    throw new ScraperBlockedError(
      "login_required",
      "The Facebook session is not logged in.",
    );
  }
}

export async function fetchGroup(options: FetchOptions): Promise<FetchResult> {
  const maxAgeDays = options.maxAgeDays ?? SCRAPER_DEFAULTS.maxAgeDays;
  const maxPosts = options.maxPosts ?? SCRAPER_DEFAULTS.maxNewPostsPerRun;
  const timeBudgetMs =
    options.timeBudgetMs ?? SCRAPER_DEFAULTS.timeBudgetMsPerGroup;
  const headless = options.headless ?? true;
  const storageState = options.storageStatePath ?? STORAGE_STATE_PATH;

  if (!existsSync(storageState)) {
    throw new Error(
      `Facebook session not found at ${storageState}. Run \`npm run scrape:login\` first.`,
    );
  }

  let browser: Browser | null = null;
  let context: BrowserContext | null = null;

  try {
    browser = await chromium.launch({
      headless,
      args: ["--disable-blink-features=AutomationControlled"],
    });
    context = await browser.newContext({
      storageState,
      locale: "vi-VN",
      timezoneId: "Asia/Ho_Chi_Minh",
      userAgent: SCRAPER_USER_AGENT,
      viewport: { width: 1_280, height: 900 },
    });

    const page = await context.newPage();
    const url = new URL(options.source.url);
    url.searchParams.set("sorting_setting", "CHRONOLOGICAL");

    await page.goto(url.toString(), {
      waitUntil: "domcontentloaded",
      timeout: 60_000,
    });
    await detectBlock(page);

    try {
      await page.waitForSelector('[role="article"], div[role="feed"]', {
        timeout: 30_000,
      });
    } catch {
      await detectBlock(page);
      return { posts: [], stopReason: "no-feed", partial: false, scanned: 0 };
    }

    const cutoff = new Date(Date.now() - maxAgeDays * 86_400_000);
    const startedAt = Date.now();
    const seenIds = new Set<string>();
    const posts: FetchedPost[] = [];

    let knownStreak = 0;
    let oldStreak = 0;
    let emptyStreak = 0;
    let stopReason = "exhausted";
    let partial = false;

    while (true) {
      if (Date.now() - startedAt > timeBudgetMs) {
        stopReason = "time-budget";
        partial = true;
        break;
      }

      const rawPosts = await collectRawPosts(page);
      let added = 0;

      for (const raw of rawPosts) {
        if (!raw.postId || seenIds.has(raw.postId)) continue;
        seenIds.add(raw.postId);

        const postedAt = postedAtFromRaw(raw);
        if (!postedAt) {
          console.warn(`[scraper] skipping post ${raw.postId}: no timestamp`);
          continue;
        }

        const known = options.isKnown(raw.postId);
        knownStreak = known ? knownStreak + 1 : 0;

        if (postedAt < cutoff) {
          oldStreak += 1;
        } else {
          oldStreak = 0;

          if (!known) {
            posts.push({
              externalPostId: raw.postId,
              url: raw.url ?? "",
              authorName: raw.authorName,
              authorId: authorIdFromHref(raw.authorHref),
              postedAt,
              text: raw.text,
              imageUrls: raw.imageUrls,
            });
            added += 1;
          }
        }

        if (posts.length >= maxPosts) {
          stopReason = "post-cap";
          partial = true;
          break;
        }

        if (
          !options.ignoreKnownStreak &&
          knownStreak >= SCRAPER_DEFAULTS.knownPostStreak
        ) {
          stopReason = "known-posts";
          break;
        }

        if (oldStreak >= SCRAPER_DEFAULTS.knownPostStreak) {
          stopReason = "age-cutoff";
          break;
        }
      }

      if (stopReason !== "exhausted") break;

      emptyStreak = added === 0 ? emptyStreak + 1 : 0;
      if (emptyStreak >= SCRAPER_DEFAULTS.emptyScrollStreak) {
        stopReason = "empty-scrolls";
        break;
      }

      if (Date.now() - startedAt > timeBudgetMs) {
        stopReason = "time-budget";
        partial = true;
        break;
      }

      await page.evaluate(() => {
        window.scrollBy(0, window.innerHeight * 0.9);
      });
      await sleep(
        SCRAPER_DEFAULTS.scrollWaitMs +
          jitter(0, 1_500) +
          jitter(SCRAPER_DEFAULTS.minDelayMs, SCRAPER_DEFAULTS.maxDelayMs),
      );
    }

    posts.sort((a, b) => b.postedAt.getTime() - a.postedAt.getTime());

    return { posts, stopReason, partial, scanned: seenIds.size };
  } finally {
    await context?.close().catch(() => {});
    await browser?.close().catch(() => {});
  }
}

export async function ensureStorageStateDirectory(): Promise<void> {
  await mkdir(dirname(STORAGE_STATE_PATH), { recursive: true });
}

export function randomDelay(): Promise<void> {
  return sleep(
    jitter(SCRAPER_DEFAULTS.minDelayMs, SCRAPER_DEFAULTS.maxDelayMs),
  );
}
