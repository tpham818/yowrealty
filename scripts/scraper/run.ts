/**
 * One scraper run (YOW-0026).
 *
 *   npm run scrape                 # incremental
 *   npm run scrape:backfill        # 30-day backfill
 *   npm run scrape -- --source=facebook:203559903815711 --limit=20
 *
 * The script opens a Playwright session, fetches recent posts, classifies them,
 * extracts facts, archives/hashes images, dedupes on image + street location,
 * translates missing halves and publishes or drafts the result. Ignored
 * wanted/spam posts never enter Postgres.
 */
import { readFile } from "node:fs/promises";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";

import * as schema from "../../src/lib/db/schema";
import { refreshListingSummary } from "../../src/lib/db/maintenance";
import { extractPost } from "../../src/lib/scraper/extract";
import { dedupePost, extractUnitKey, type DedupePost } from "../../src/lib/scraper/dedupe";
import { ingestImages } from "../../src/lib/scraper/images";
import { isOutsideDaNangText } from "../../src/lib/scraper/locations";
import { normalizeStreetName } from "../../src/lib/scraper/normalize";
import { publishPost } from "../../src/lib/scraper/publish";
import {
  createScraperRepository,
  type ScraperRepository,
} from "../../src/lib/scraper/repository";
import { SeenCache } from "../../src/lib/scraper/seen-cache";
import {
  enabledScrapeSources,
  type ScrapeSource,
} from "../../src/lib/scraper/sources";
import {
  createGeminiTranslator,
  buildBilingualPost,
} from "../../src/lib/scraper/translate";
import type { Gazetteer } from "../../src/lib/scraper/gazetteer";
import { SCRAPER_DEFAULTS } from "../../src/lib/scraper/config";
import type { FetchedPost } from "../../src/lib/scraper/types";

import { sendScraperAlert } from "./alert";
import { fetchGroup, ScraperBlockedError } from "./fetch";

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // Optional; launchd/CI inject env vars directly.
  }
}

interface Counts {
  postsFetched: number;
  postsNew: number;
  offers: number;
  ignored: number;
  published: number;
  drafted: number;
  errors: number;
}

function emptyCounts(): Counts {
  return {
    postsFetched: 0,
    postsNew: 0,
    offers: 0,
    ignored: 0,
    published: 0,
    drafted: 0,
    errors: 0,
  };
}

function parseArgs(): {
  backfillDays: number | null;
  sourceId: string | null;
  limit: number | null;
} {
  const args = process.argv.slice(2);
  const backfillArg = args.find((arg) => arg.startsWith("--backfill"));
  const source = args.find((arg) => arg.startsWith("--source="));
  const limit = args.find((arg) => arg.startsWith("--limit="));

  const backfillDays = backfillArg
    ? Number(backfillArg.split("=")[1] ?? SCRAPER_DEFAULTS.backfillMaxAgeDays)
    : null;

  return {
    backfillDays:
      backfillDays !== null && Number.isFinite(backfillDays)
        ? backfillDays
        : backfillArg
          ? SCRAPER_DEFAULTS.backfillMaxAgeDays
          : null,
    sourceId: source?.split("=")[1] ?? null,
    limit: limit ? Number(limit.split("=")[1]) : null,
  };
}

async function loadGazetteer(): Promise<Gazetteer | null> {
  try {
    const raw = await readFile(".data/geo/da-nang-streets.json", "utf8");
    return JSON.parse(raw) as Gazetteer;
  } catch {
    console.warn(
      "[scraper] No street gazetteer at .data/geo/da-nang-streets.json. " +
        "Run `npm run geo:streets`; location drafts will be more common.",
    );
    return null;
  }
}

async function processPost(input: {
  post: FetchedPost;
  source: ScrapeSource;
  repo: ScraperRepository;
  gazetteer: Gazetteer | null;
  translate: ReturnType<typeof createGeminiTranslator>;
  candidates: DedupePost[];
  seen: SeenCache;
  counts: Counts;
  repoSlugs: Set<string>;
}): Promise<void> {
  const {
    post,
    source,
    repo,
    gazetteer,
    translate,
    candidates,
    seen,
    counts,
    repoSlugs,
  } = input;

  const existing = await repo.findPost("facebook", post.externalPostId);
  if (existing) {
    seen.add({
      source: "facebook",
      externalPostId: post.externalPostId,
      category: "known",
    });
    return;
  }

  const extraction = extractPost(post.text, {
    defaultKind: source.defaultKind,
    imageCount: post.imageUrls.length,
    gazetteer,
  });

  if (extraction.classification.class !== "offer") {
    counts.ignored += 1;
    seen.add({
      source: "facebook",
      externalPostId: post.externalPostId,
      category: extraction.classification.class,
    });
    return;
  }

  counts.offers += 1;

  const ingested = await ingestImages(post.imageUrls);
  if (ingested.failures.length > 0) {
    console.warn(
      `[scraper] ${post.externalPostId}: ${ingested.failures.length} image issue(s)`,
    );
  }

  const target: DedupePost = {
    listingId: null,
    imageHashes: ingested.images.map((image) => image.hash),
    normalizedStreet: extraction.street
      ? normalizeStreetName(extraction.street)
      : null,
    lat: extraction.lat,
    lng: extraction.lng,
    unitKey: extractUnitKey(post.text),
    postedAt: post.postedAt,
  };

  const duplicate = dedupePost(target, candidates);
  const posterId = await repo.getOrCreatePoster({
    source: "facebook",
    externalId: post.authorId ?? post.authorName,
    displayName: post.authorName,
    profileUrl: null,
  });

  const bilingual = await buildBilingualPost(
    post.text,
    extraction.language,
    extraction.bilingual,
    translate,
  );

  const result = await publishPost({
    source: "facebook",
    sourceGroupId: source.groupId,
    post,
    extraction,
    posterId,
    images: ingested.images,
    bilingual,
    duplicate,
    outsideArea:
      extraction.districtId === null && isOutsideDaNangText(post.text),
    repo,
    takenSlugs: repoSlugs,
  });

  if (result.kind === "published") counts.published += 1;
  else if (result.kind === "draft" || result.kind === "post-only") {
    counts.drafted += 1;
  }

  seen.add({
    source: "facebook",
    externalPostId: post.externalPostId,
    category: "offer",
  });

  if (result.listingId) {
    target.listingId = result.listingId;
    candidates.push(target);
  }

  console.log(
    `[scraper] ${post.externalPostId}: ${extraction.classification.class}/${extraction.classification.listingKind ?? "?"} ` +
      `→ ${result.kind}${duplicate.decision !== "none" ? ` (${duplicate.decision})` : ""}`,
  );
}

async function main(): Promise<void> {
  const { backfillDays, sourceId, limit } = parseArgs();
  const sources = enabledScrapeSources().filter(
    (source) => sourceId === null || source.id === sourceId,
  );

  if (sources.length === 0) {
    throw new Error(`No enabled scrape source matches ${sourceId ?? "(all)"}.`);
  }

  const connectionString =
    process.env.DIRECT_URL?.trim() ?? process.env.DATABASE_URL?.trim();

  if (!connectionString) {
    throw new Error("DATABASE_URL or DIRECT_URL must be set to run the scraper.");
  }

  const pool = new Pool({ connectionString, max: 2 });
  const db = drizzle(pool, { schema });
  const repo = createScraperRepository(db);
  const seen = new SeenCache();
  const gazetteer = await loadGazetteer();
  const translate = createGeminiTranslator();
  if (!translate) {
    console.warn(
      "[scraper] GEMINI_API_KEY is not set. Posts that need translation " +
        "will be drafted instead of published.",
    );
  }
  const overallStarted = Date.now();
  let exitCode = 0;

  try {
    const takenSlugs = await repo.takenSlugs();

    for (const source of sources) {
      const counts = emptyCounts();
      const last = await repo.lastRun(source.groupId);
      const cursorBefore = last?.cursorAfter ?? null;
      const ignoreKnownStreak =
        last?.status === "partial" || last?.status === "error";
      let runId: string | null = null;

      const remainingTotal =
        SCRAPER_DEFAULTS.totalTimeBudgetMs - (Date.now() - overallStarted);
      const timeBudgetMs = Math.max(
        60_000,
        Math.min(SCRAPER_DEFAULTS.timeBudgetMsPerGroup, remainingTotal),
      );

      try {
        runId = await repo.createScrapeRun(source.groupId, cursorBefore);

        const fetch = await fetchGroup({
          source,
          isKnown: (externalPostId) =>
            seen.has("facebook", externalPostId),
          maxAgeDays:
            backfillDays ?? SCRAPER_DEFAULTS.maxAgeDays,
          maxPosts:
            limit ??
            (backfillDays
              ? SCRAPER_DEFAULTS.maxNewPostsBackfill
              : SCRAPER_DEFAULTS.maxNewPostsPerRun),
          timeBudgetMs,
          headless: process.env.SCRAPER_HEADLESS !== "false",
          ignoreKnownStreak,
        });

        counts.postsFetched = fetch.scanned;
        counts.postsNew = fetch.posts.length;

        const candidates: DedupePost[] = [];
        const recent = await repo.recentDedupeCandidates();
        for (const row of recent) {
          if (!row.listingId) continue;
          candidates.push({
            listingId: row.listingId,
            imageHashes: row.imageHashes,
            normalizedStreet: row.normalizedStreet,
            lat: row.lat,
            lng: row.lng,
            unitKey: extractUnitKey(row.rawText),
            postedAt: row.postedAt,
          });
        }

        for (const post of fetch.posts) {
          try {
            await processPost({
              post,
              source,
              repo,
              gazetteer,
              translate,
              candidates,
              seen,
              counts,
              // kept in a wrapper object so the helper sees the mutable set
              repoSlugs: takenSlugs,
            });
          } catch (error) {
            counts.errors += 1;
            console.error(
              `[scraper] ${post.externalPostId} failed:`,
              error,
            );
          }
        }

        // Duplicate reposts can also lower a price, so refresh even when no
        // new listing was created.
        await refreshListingSummary(db);

        const cursorAfter =
          fetch.posts[fetch.posts.length - 1]?.postedAt.toISOString() ?? null;

        await repo.finishScrapeRun(runId, {
          status: fetch.partial ? "partial" : "success",
          ...counts,
          errorMessage: null,
          cursorBefore,
          cursorAfter,
        });

        console.log(
          `[scraper] ${source.name}: ${fetch.stopReason}, ` +
            `${counts.postsNew} new, ${counts.published} published, ` +
            `${counts.drafted} drafted, ${counts.ignored} ignored, ` +
            `${counts.errors} errors`,
        );
      } catch (error) {
        exitCode = 1;
        const status =
          error instanceof ScraperBlockedError ? error.status : "error";
        const message = error instanceof Error ? error.message : String(error);

        if (runId) {
          await repo.finishScrapeRun(runId, {
            status,
            ...counts,
            errorMessage: message,
            cursorBefore,
            cursorAfter: null,
          });
        }

        await sendScraperAlert(
          status === "login_required"
            ? "Facebook login required"
            : status === "checkpoint"
              ? "Facebook checkpoint"
              : "Scraper run failed",
          `${source.name} (${source.groupId})\n\n${message}`,
        );

        if (error instanceof ScraperBlockedError) break;
      }
    }
  } finally {
    seen.close();
    await pool.end();
  }

  process.exitCode = exitCode;
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
