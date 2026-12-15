/**
 * Import blog images into R2.
 *
 * Two modes:
 *
 * 1. Fixture covers (default). Imports the committed seed cover sources:
 *
 *      BLOG_IMPORT_DIRECT_URL=postgres://yow:yow@127.0.0.1:5434/yowrealty \
 *        npm run media:import-blog
 *
 * 2. One generated article (`--article`). Imports the cover and inline images
 *    listed in `imageSources`, sets the post fields, and rewrites every
 *    `{{IMAGE_n}}` placeholder in both bodies with the public R2 URL:
 *
 *      BLOG_IMPORT_DIRECT_URL=postgres://yow:yow@127.0.0.1:5434/yowrealty \
 *        npm run media:import-blog -- --article tickets/output/T03.json
 *
 * In both modes the public derivatives go to `blog/`, the private originals to
 * `originals/blog/<hash>`, and the database stores derivative keys, never the
 * stock source URL. It is idempotent: content-addressed keys are overwritten
 * with identical bytes, so re-running is safe.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { eq } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { BLOG_FIXTURES } from "../src/lib/data/blog-fixtures";
import {
  mediaContentHash,
  processPhoto,
} from "../src/lib/media/photo-processing";
import {
  detectImageContentType,
  isMediaStorageConfigured,
  putOriginalObject,
  putPublicObject,
} from "../src/lib/media/r2";
import * as schema from "../src/lib/db/schema";

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // Optional; CI can inject env vars directly.
  }
}

const connectionString =
  process.env.BLOG_IMPORT_DIRECT_URL?.trim() ??
  process.env.DIRECT_URL?.trim() ??
  process.env.DATABASE_URL?.trim();

if (!connectionString) {
  console.error(
    "BLOG_IMPORT_DIRECT_URL, DIRECT_URL or DATABASE_URL must be set to import blog media.",
  );
  process.exit(1);
}

if (!isMediaStorageConfigured()) {
  console.error("R2 must be configured to import blog media.");
  process.exit(1);
}

const BLOG_CATEGORIES = [
  "travel",
  "market",
  "urban",
  "living",
  "legal",
  "news",
  "projects",
] as const;

const PUBLIC_URL_BASE = process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.trim().replace(
  /\/+$/,
  "",
);

type BlogDatabase = NodePgDatabase<typeof schema>;

type BlogCategory = (typeof BLOG_CATEGORIES)[number];

interface ArticleImageSource {
  /** `cover` or `inline-<n>`. */
  role: string;
  /** File path relative to the article JSON. */
  file: string;
  kind?: "photo" | "chart" | "infographic";
  origin: "stock" | "ai" | "official" | "permission";
  /** Placeholder replaced in the body, for inline images. */
  placeholder?: string;
  sourceUrl?: string;
  license?: string;
  generator?: string;
  /** Filled in by this script after upload. */
  r2Key?: string;
}

interface ArticleJson {
  id: string;
  slug: string;
  category: string;
  status?: string;
  titleEn: string;
  titleVi: string;
  excerptEn: string;
  excerptVi: string;
  bodyEn: string;
  bodyVi: string;
  coverAltEn?: string;
  coverAltVi?: string;
  imageSources?: ArticleImageSource[];
}

/** Public URL for a stored derivative key. Mirrors `resolveStoredMediaUrl`. */
function publicUrl(storageKey: string): string {
  const clean = storageKey.replace(/^\/+/, "");

  if (PUBLIC_URL_BASE) {
    return `${PUBLIC_URL_BASE}/${clean}`;
  }

  return `/uploads/${clean}`;
}

async function uploadImage(filePath: string): Promise<string> {
  let bytes: Uint8Array;

  try {
    bytes = new Uint8Array(await readFile(filePath));
  } catch {
    throw new Error(`Image file not found: ${filePath}`);
  }

  const contentType = detectImageContentType(bytes);

  if (!contentType) {
    throw new Error(`Unsupported image type: ${filePath}`);
  }

  const processed = await processPhoto(bytes, { prefix: "blog" });

  for (const derivative of processed.derivatives) {
    await putPublicObject(
      derivative.key,
      derivative.body,
      derivative.contentType,
    );
  }

  const hash = mediaContentHash(bytes);

  await putOriginalObject(`originals/blog/${hash}`, bytes, contentType);

  return processed.storageKey;
}

function replacePlaceholder(
  body: string,
  placeholder: string,
  url: string,
): string {
  return body.split(placeholder).join(url);
}

function assertArticle(value: unknown): asserts value is ArticleJson {
  const article = value as Partial<ArticleJson> | null;

  if (!article || typeof article !== "object") {
    throw new Error("Article JSON must be an object.");
  }

  for (const field of [
    "id",
    "slug",
    "category",
    "titleEn",
    "titleVi",
    "excerptEn",
    "excerptVi",
    "bodyEn",
    "bodyVi",
  ] as const) {
    if (typeof article[field] !== "string" || !article[field]) {
      throw new Error(`Article JSON is missing "${field}".`);
    }
  }

  if (!BLOG_CATEGORIES.includes(article.category as BlogCategory)) {
    throw new Error(
      `Unknown category "${article.category}". Expected one of ${BLOG_CATEGORIES.join(", ")}.`,
    );
  }

  const slug = article.slug;

  if (
    typeof slug !== "string" ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
  ) {
    throw new Error(`Invalid slug "${String(article.slug)}".`);
  }

  if (!Array.isArray(article.imageSources) || article.imageSources.length === 0) {
    throw new Error("Article JSON has no `imageSources` to import.");
  }
}

async function importArticle(
  db: BlogDatabase,
  articlePath: string,
): Promise<void> {
  const resolved = path.resolve(articlePath);
  const articleDir = path.dirname(resolved);
  const raw = await readFile(resolved, "utf8");
  const parsed: unknown = JSON.parse(raw);

  assertArticle(parsed);
  const article = parsed;

  let coverImageUrl = "";
  let bodyEn = article.bodyEn;
  let bodyVi = article.bodyVi;

  for (const source of article.imageSources!) {
    if (!source.file) {
      throw new Error(`Image source "${source.role}" has no file.`);
    }

    const filePath = path.isAbsolute(source.file)
      ? source.file
      : path.resolve(articleDir, source.file);

    const storageKey = await uploadImage(filePath);
    const url = publicUrl(storageKey);

    source.r2Key = storageKey;

    if (source.role === "cover") {
      coverImageUrl = storageKey;
      console.log(`cover -> ${storageKey}`);
      continue;
    }

    if (!source.placeholder) {
      throw new Error(
        `Inline image "${source.role}" needs a placeholder to rewrite.`,
      );
    }

    bodyEn = replacePlaceholder(bodyEn, source.placeholder, url);
    bodyVi = replacePlaceholder(bodyVi, source.placeholder, url);
    console.log(`${source.role} (${source.placeholder}) -> ${storageKey}`);
  }

  if (!coverImageUrl) {
    throw new Error("imageSources is missing a `cover` entry.");
  }

  const values = {
    category: article.category,
    titleEn: article.titleEn,
    titleVi: article.titleVi,
    excerptEn: article.excerptEn,
    excerptVi: article.excerptVi,
    bodyEn,
    bodyVi,
    coverImageUrl,
    coverAltEn: article.coverAltEn ?? "",
    coverAltVi: article.coverAltVi ?? "",
  };

  const existing = await db
    .select({ id: schema.blogPosts.id, version: schema.blogPosts.version })
    .from(schema.blogPosts)
    .where(eq(schema.blogPosts.slug, article.slug))
    .limit(1);

  if (existing[0]) {
    await db
      .update(schema.blogPosts)
      .set({
        ...values,
        version: existing[0].version + 1,
        updatedAt: new Date(),
      })
      .where(eq(schema.blogPosts.id, existing[0].id));
    console.log(`Updated blog_posts row for "${article.slug}".`);
  } else {
    await db.insert(schema.blogPosts).values({
      slug: article.slug,
      status: "draft",
      ...values,
      version: 1,
    });
    console.log(`Inserted blog_posts row for "${article.slug}" as draft.`);
  }

  // Persist resolved keys and URLs back into the article JSON so the file on
  // disk matches what was published and keeps its provenance.
  const updated: ArticleJson = {
    ...article,
    bodyEn,
    bodyVi,
    imageSources: article.imageSources,
  };

  await writeFile(resolved, `${JSON.stringify(updated, null, 2)}\n`, "utf8");
  console.log(`Rewrote ${path.relative(process.cwd(), resolved)}.`);
}

async function importFixtures(db: BlogDatabase): Promise<void> {
  for (const fixture of BLOG_FIXTURES) {
    // Draft fixtures have no cover until the team generates one.
    const image = fixture.image;

    if (!image) {
      continue;
    }

    const sourcePath = path.resolve(image.source);
    const storageKey = await uploadImage(sourcePath);

    const updated = await db
      .update(schema.blogPosts)
      .set({ coverImageUrl: storageKey })
      .where(eq(schema.blogPosts.slug, fixture.slug))
      .returning({ id: schema.blogPosts.id });

    if (updated.length === 0) {
      console.warn(
        `No blog_posts row for "${fixture.slug}"; run db:seed first.`,
      );
    }

    console.log(`${fixture.slug} -> ${storageKey}`);
  }
}

async function main(): Promise<void> {
  const pool = new Pool({ connectionString });
  const db = drizzle(pool, { schema });

  try {
    const articleFlag = process.argv.indexOf("--article");
    const articlePath =
      articleFlag !== -1 ? process.argv[articleFlag + 1] : undefined;

    if (articleFlag !== -1 && !articlePath) {
      throw new Error("--article requires a path to an article JSON file.");
    }

    if (articlePath) {
      await importArticle(db, articlePath);
    } else {
      await importFixtures(db);
    }
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
