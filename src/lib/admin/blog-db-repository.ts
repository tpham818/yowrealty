import { and, asc, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

import type { BlogCategory } from "@/lib/data/blog-categories";
import * as schema from "@/lib/db/schema";
import { toIsoDate } from "@/lib/format/date";

import type { BlogInput } from "./blog-validation";
import type {
  AdminBlogFilters,
  AdminBlogListItem,
  AdminBlogPage,
  AdminBlogPost,
  AdminBlogStatus,
  AdminBlogWriteResult,
} from "./blog-types";

const POSTS = schema.blogPosts;
const PAGE_SIZE = 20;

export type BlogAdminDatabase = PgDatabase<PgQueryResultHKT, typeof schema>;
type BlogRow = typeof POSTS.$inferSelect;

function isoOrNull(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

function dateOrNull(value: Date | null): string | null {
  return value ? toIsoDate(value) : null;
}

function toAdminPost(row: BlogRow): AdminBlogPost {
  return {
    id: row.id,
    slug: row.slug,
    category: row.category as BlogCategory,
    status: row.status as AdminBlogStatus,
    titleVi: row.titleVi,
    titleEn: row.titleEn,
    excerptVi: row.excerptVi,
    excerptEn: row.excerptEn,
    bodyVi: row.bodyVi,
    bodyEn: row.bodyEn,
    coverImageUrl: row.coverImageUrl,
    coverAltVi: row.coverAltVi,
    coverAltEn: row.coverAltEn,
    publishedAt: dateOrNull(row.publishedAt),
    archivedAt: isoOrNull(row.archivedAt),
    version: row.version,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toListItem(row: BlogRow): AdminBlogListItem {
  return {
    id: row.id,
    slug: row.slug,
    titleVi: row.titleVi,
    titleEn: row.titleEn,
    category: row.category as BlogCategory,
    status: row.status as AdminBlogStatus,
    publishedAt: dateOrNull(row.publishedAt),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

function listConditions(filters: AdminBlogFilters): SQL[] {
  const conditions: SQL[] = [];

  if (filters.status && filters.status !== "all") {
    conditions.push(eq(POSTS.status, filters.status));
  }

  if (filters.category && filters.category !== "all") {
    conditions.push(eq(POSTS.category, filters.category));
  }

  const query = filters.q?.trim();

  if (query) {
    const pattern = `%${escapeLike(query)}%`;

    conditions.push(
      or(
        ilike(POSTS.slug, pattern),
        ilike(POSTS.titleVi, pattern),
        ilike(POSTS.titleEn, pattern),
      )!,
    );
  }

  return conditions;
}

function publishedDate(value: string): Date | null {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}

export function createAdminBlogRepository(db: BlogAdminDatabase) {
  async function getById(id: string): Promise<AdminBlogPost | null> {
    const [row] = await db
      .select()
      .from(POSTS)
      .where(eq(POSTS.id, id))
      .limit(1);

    return row ? toAdminPost(row) : null;
  }

  async function list(filters: AdminBlogFilters = {}): Promise<AdminBlogPage> {
    const page = Math.max(1, Math.trunc(filters.page ?? 1));
    const conditions = listConditions(filters);
    const where = conditions.length ? and(...conditions) : undefined;

    const [rows, countRows] = await Promise.all([
      db
        .select()
        .from(POSTS)
        .where(where)
        .orderBy(desc(POSTS.updatedAt), asc(POSTS.slug))
        .limit(PAGE_SIZE)
        .offset((page - 1) * PAGE_SIZE),
      db
        .select({ value: sql<number>`count(*)::int` })
        .from(POSTS)
        .where(where),
    ]);

    const total = countRows[0]?.value ?? 0;

    return {
      items: rows.map(toListItem),
      total,
      page,
      pageSize: PAGE_SIZE,
      totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    };
  }

  async function takenSlugs(): Promise<Set<string>> {
    const rows = await db.select({ slug: POSTS.slug }).from(POSTS);

    return new Set(rows.map((row) => row.slug));
  }

  async function create(
    input: BlogInput,
    slug: string,
  ): Promise<AdminBlogPost> {
    const [row] = await db
      .insert(POSTS)
      .values({
        slug,
        category: input.category,
        status: "draft",
        titleVi: input.titleVi,
        titleEn: input.titleEn,
        excerptVi: input.excerptVi,
        excerptEn: input.excerptEn,
        bodyVi: input.bodyVi,
        bodyEn: input.bodyEn,
        coverImageUrl: input.coverImageUrl,
        coverAltVi: input.coverAltVi,
        coverAltEn: input.coverAltEn,
        publishedAt: publishedDate(input.publishedAt),
        archivedAt: null,
        version: 1,
      })
      .returning();

    if (!row) {
      throw new Error("Creating a blog post returned no row.");
    }

    return toAdminPost(row);
  }

  async function update(
    id: string,
    expectedVersion: number,
    input: BlogInput,
    slug: string,
  ): Promise<AdminBlogWriteResult> {
    const [row] = await db
      .update(POSTS)
      .set({
        slug,
        category: input.category,
        titleVi: input.titleVi,
        titleEn: input.titleEn,
        excerptVi: input.excerptVi,
        excerptEn: input.excerptEn,
        bodyVi: input.bodyVi,
        bodyEn: input.bodyEn,
        coverImageUrl: input.coverImageUrl,
        coverAltVi: input.coverAltVi,
        coverAltEn: input.coverAltEn,
        publishedAt: input.publishedAt
          ? publishedDate(input.publishedAt)
          : sql`${POSTS.publishedAt}`,
        version: sql`${POSTS.version} + 1`,
        updatedAt: new Date(),
      })
      .where(and(eq(POSTS.id, id), eq(POSTS.version, expectedVersion)))
      .returning();

    if (!row) {
      const exists = await getById(id);

      return exists ? { status: "conflict" } : { status: "notFound" };
    }

    return { status: "ok", post: toAdminPost(row) };
  }

  async function updateStatus(
    id: string,
    expectedVersion: number,
    status: AdminBlogStatus,
  ): Promise<AdminBlogWriteResult> {
    const set: Record<string, unknown> = {
      status,
      version: sql`${POSTS.version} + 1`,
      updatedAt: new Date(),
    };

    if (status === "published") {
      set.publishedAt = sql`coalesce(${POSTS.publishedAt}, now())`;
      set.archivedAt = null;
    } else if (status === "draft") {
      set.archivedAt = null;
    } else {
      set.archivedAt = sql`now()`;
    }

    const [row] = await db
      .update(POSTS)
      .set(set)
      .where(and(eq(POSTS.id, id), eq(POSTS.version, expectedVersion)))
      .returning();

    if (!row) {
      const exists = await getById(id);

      return exists ? { status: "conflict" } : { status: "notFound" };
    }

    return { status: "ok", post: toAdminPost(row) };
  }

  async function remove(id: string): Promise<boolean> {
    const rows = await db
      .delete(POSTS)
      .where(eq(POSTS.id, id))
      .returning({ id: POSTS.id });

    return rows.length > 0;
  }

  return {
    getById,
    list,
    takenSlugs,
    create,
    update,
    updateStatus,
    remove,
  };
}

export type AdminBlogRepository = ReturnType<typeof createAdminBlogRepository>;
