// @vitest-environment node

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { BlogInput } from "@/lib/admin/blog-validation";
import { createDbBlogRepository } from "@/lib/blog/repository";
import { seedDatabase } from "@/lib/db/seed";
import { createTestDatabase } from "@/lib/db/testing";

import { createAdminBlogRepository } from "./blog-db-repository";

let client: Awaited<ReturnType<typeof createTestDatabase>>["client"];
let db: Awaited<ReturnType<typeof createTestDatabase>>["db"];
let admin: ReturnType<typeof createAdminBlogRepository>;
let publicRepo: ReturnType<typeof createDbBlogRepository>;

beforeAll(async () => {
  const testDatabase = await createTestDatabase();

  client = testDatabase.client;
  db = testDatabase.db;
  admin = createAdminBlogRepository(db);
  publicRepo = createDbBlogRepository(db);
  await seedDatabase(db, { reset: true });
});

afterAll(async () => {
  await client.close();
});

function blogInput(overrides: Partial<BlogInput> = {}): BlogInput {
  return {
    version: 1,
    slug: "",
    category: "travel",
    titleVi: "Bài viết kiểm thử quản trị",
    titleEn: "Admin test blog post",
    excerptVi: "Tóm tắt kiểm thử",
    excerptEn: "Test excerpt",
    bodyVi: "Nội dung **Markdown** tiếng Việt.",
    bodyEn: "English **Markdown** body.",
    coverImageUrl: "blog/0123456789abcdef-1200.avif",
    coverAltVi: "Ảnh bìa kiểm thử",
    coverAltEn: "Test cover",
    publishedAt: "",
    ...overrides,
  };
}

describe("admin blog lifecycle", () => {
  it("creates a draft, publishes it, archives it and deletes it", async () => {
    const created = await admin.create(
      blogInput(),
      "admin-lifecycle-blog-post",
    );

    expect(created.status).toBe("draft");
    expect(created.version).toBe(1);
    expect(
      await publicRepo.getPublishedBySlug("admin-lifecycle-blog-post"),
    ).toBeNull();

    const published = await admin.updateStatus(
      created.id,
      created.version,
      "published",
    );

    expect(published.status).toBe("ok");

    if (published.status !== "ok") {
      throw new Error("expected publish to succeed");
    }

    expect(published.post.status).toBe("published");
    expect(published.post.publishedAt).not.toBeNull();
    expect(
      await publicRepo.getPublishedBySlug("admin-lifecycle-blog-post"),
    ).not.toBeNull();

    const archived = await admin.updateStatus(
      created.id,
      published.post.version,
      "archived",
    );

    expect(archived.status).toBe("ok");
    expect(
      await publicRepo.getPublishedBySlug("admin-lifecycle-blog-post"),
    ).toBeNull();

    expect(await admin.remove(created.id)).toBe(true);
    expect(await admin.getById(created.id)).toBeNull();
  });

  it("updates content and rejects a stale version", async () => {
    const created = await admin.create(blogInput(), "admin-version-blog-post");
    const updated = await admin.update(
      created.id,
      created.version,
      blogInput({
        titleVi: "Tiêu đề đã sửa",
        titleEn: "Updated title",
      }),
      "admin-version-blog-post",
    );

    expect(updated.status).toBe("ok");

    if (updated.status !== "ok") {
      throw new Error("expected update to succeed");
    }

    expect(updated.post.titleVi).toBe("Tiêu đề đã sửa");
    expect(updated.post.version).toBe(created.version + 1);

    const conflict = await admin.update(
      created.id,
      created.version,
      blogInput(),
      "admin-version-blog-post",
    );

    expect(conflict.status).toBe("conflict");
  });

  it("filters the dashboard list by status, category and query", async () => {
    await admin.create(
      blogInput({ category: "legal", titleEn: "Legal filter target" }),
      "admin-filter-legal-post",
    );

    const legal = await admin.list({
      status: "draft",
      category: "legal",
      q: "filter target",
    });

    expect(legal.items.map((item) => item.slug)).toContain(
      "admin-filter-legal-post",
    );
    expect(legal.items.every((item) => item.status === "draft")).toBe(true);
    expect(legal.items.every((item) => item.category === "legal")).toBe(true);
  });

  it("reports the slugs already in use", async () => {
    const slugs = await admin.takenSlugs();

    expect(slugs.has("top-things-to-do-in-da-nang")).toBe(true);
    expect(slugs.has("admin-filter-legal-post")).toBe(true);
  });
});
