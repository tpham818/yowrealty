// @vitest-environment node

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { seedDatabase } from "@/lib/db/seed";
import * as schema from "@/lib/db/schema";
import { createTestDatabase } from "@/lib/db/testing";
import { BLOG_FIXTURES } from "@/lib/data/blog-fixtures";

import { createDbBlogRepository } from "./repository";

let client: Awaited<ReturnType<typeof createTestDatabase>>["client"];
let db: Awaited<ReturnType<typeof createTestDatabase>>["db"];
let repo: ReturnType<typeof createDbBlogRepository>;

beforeAll(async () => {
  const testDatabase = await createTestDatabase();

  client = testDatabase.client;
  db = testDatabase.db;
  repo = createDbBlogRepository(db);
  await seedDatabase(db, { reset: true });
});

afterAll(async () => {
  await client.close();
});

describe("public blog repository", () => {
  it("lists published posts newest first", async () => {
    const posts = await repo.listPublished();
    const publishedFixtures = BLOG_FIXTURES.filter(
      (post) => (post.status ?? "published") === "published",
    );

    expect(posts).toHaveLength(publishedFixtures.length);
    expect(posts.map((post) => post.slug)).toEqual(
      [...publishedFixtures]
        .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
        .map((post) => post.slug),
    );
    expect(posts.every((post) => post.status === "published")).toBe(true);
  });

  it("finds a published post by slug", async () => {
    const fixture = BLOG_FIXTURES.find(
      (post) => (post.status ?? "published") === "published",
    )!;
    const post = await repo.getPublishedBySlug(fixture.slug);

    expect(post).not.toBeNull();
    expect(post?.title.vi).toBe(fixture.title.vi);
    expect(post?.title.en).toBe(fixture.title.en);
    expect(post?.body.vi).toBe(fixture.body.vi.join("\n\n"));
    expect(post?.body.en).toBe(fixture.body.en.join("\n\n"));
    expect(post?.date).toBe(fixture.date);
  });

  it("never exposes drafts or archived posts", async () => {
    await db.insert(schema.blogPosts).values({
      slug: "hidden-blog-post",
      category: "travel",
      status: "draft",
      titleVi: "Bài viết ẩn",
      titleEn: "Hidden post",
    });

    const posts = await repo.listPublished();
    const slugs = await repo.publishedSlugs();

    expect(posts.map((post) => post.slug)).not.toContain("hidden-blog-post");
    expect(slugs).not.toContain("hidden-blog-post");
    expect(await repo.getPublishedBySlug("hidden-blog-post")).toBeNull();
  });

  it("prefers the same category for related posts", async () => {
    const related = await repo.getRelated(
      "top-things-to-do-in-da-nang",
      "travel",
      3,
    );

    expect(related[0]?.slug).toBe("best-beaches-in-da-nang");
    expect(related.map((post) => post.slug)).not.toContain(
      "top-things-to-do-in-da-nang",
    );
  });

  it("returns published slugs for the sitemap", async () => {
    await db
      .update(schema.blogPosts)
      .set({ status: "archived", archivedAt: new Date() })
      .where(eq(schema.blogPosts.slug, "best-beaches-in-da-nang"));

    const slugs = await repo.publishedSlugs();

    expect(slugs).not.toContain("best-beaches-in-da-nang");
    expect(slugs).toContain("top-things-to-do-in-da-nang");
  });
});
