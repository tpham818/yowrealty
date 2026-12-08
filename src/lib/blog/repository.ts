import "server-only";

import { and, desc, eq, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

import type { BlogCategory } from "@/lib/data/blog-categories";
import { getDb } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { toIsoDate } from "@/lib/format/date";
import { resolveImageSource } from "@/lib/media/url";
import type { BlogPost, BlogPostPreview, BlogStatus } from "@/types/blog";

/**
 * Public blog repository. Every read filters `status = 'published'`; drafts
 * and archived posts are only reachable through the dashboard.
 *
 * The repository is pure so integration tests can run it against PGlite. The
 * exported functions below wrap it with the app's configured Neon client.
 */
export type BlogDatabase = PgDatabase<PgQueryResultHKT, typeof schema>;

const POSTS = schema.blogPosts;
type BlogRow = typeof POSTS.$inferSelect;

function toBlogPost(row: BlogRow): BlogPost {
  const published = row.publishedAt ?? row.createdAt;

  return {
    id: row.id,
    slug: row.slug,
    category: row.category as BlogCategory,
    status: row.status as BlogStatus,
    title: { vi: row.titleVi, en: row.titleEn },
    excerpt: { vi: row.excerptVi, en: row.excerptEn },
    body: { vi: row.bodyVi, en: row.bodyEn },
    image: {
      src: resolveImageSource(row.coverImageUrl, "blog cover"),
      alt: { vi: row.coverAltVi, en: row.coverAltEn },
    },
    date: toIsoDate(published),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toBlogPostPreview(post: BlogPost): BlogPostPreview {
  return {
    id: post.id,
    slug: post.slug,
    category: post.category,
    status: post.status,
    title: post.title,
    excerpt: post.excerpt,
    image: post.image,
    date: post.date,
    updatedAt: post.updatedAt,
  };
}

export function createDbBlogRepository(db: BlogDatabase) {
  async function listPublished(): Promise<BlogPost[]> {
    const rows = await db
      .select()
      .from(POSTS)
      .where(eq(POSTS.status, "published"))
      .orderBy(desc(POSTS.publishedAt), desc(POSTS.createdAt));

    return rows.map(toBlogPost);
  }

  async function getPublishedBySlug(slug: string): Promise<BlogPost | null> {
    const [row] = await db
      .select()
      .from(POSTS)
      .where(and(eq(POSTS.status, "published"), eq(POSTS.slug, slug)))
      .limit(1);

    return row ? toBlogPost(row) : null;
  }

  /**
   * Related posts prefer the same category, then fall back to the newest
   * published posts. The boolean sort puts matches first without a second
   * round trip.
   */
  async function getRelated(
    slug: string,
    category: BlogCategory,
    limit = 3,
  ): Promise<BlogPostPreview[]> {
    const rows = await db
      .select()
      .from(POSTS)
      .where(and(eq(POSTS.status, "published"), sql`${POSTS.slug} <> ${slug}`))
      .orderBy(
        desc(sql`${POSTS.category} = ${category}`),
        desc(POSTS.publishedAt),
        desc(POSTS.createdAt),
      )
      .limit(limit);

    return rows.map((row) => toBlogPostPreview(toBlogPost(row)));
  }

  async function publishedSlugs(): Promise<string[]> {
    const rows = await db
      .select({ slug: POSTS.slug })
      .from(POSTS)
      .where(eq(POSTS.status, "published"))
      .orderBy(desc(POSTS.publishedAt), desc(POSTS.createdAt));

    return rows.map((row) => row.slug);
  }

  return {
    listPublished,
    getPublishedBySlug,
    getRelated,
    publishedSlugs,
  };
}

export type DbBlogRepository = ReturnType<typeof createDbBlogRepository>;

let cachedRepository: DbBlogRepository | null = null;

function databaseRepository(): DbBlogRepository {
  cachedRepository ??= createDbBlogRepository(getDb());

  return cachedRepository;
}

export async function getPublishedBlogPosts(): Promise<BlogPost[]> {
  return databaseRepository().listPublished();
}

export async function getPublishedBlogPostBySlug(
  slug: string,
): Promise<BlogPost | null> {
  return databaseRepository().getPublishedBySlug(slug);
}

export async function getRelatedBlogPosts(
  slug: string,
  category: BlogCategory,
  limit = 3,
): Promise<BlogPostPreview[]> {
  return databaseRepository().getRelated(slug, category, limit);
}

export async function getPublishedBlogSlugs(): Promise<string[]> {
  return databaseRepository().publishedSlugs();
}
