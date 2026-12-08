import { describe, expect, it } from "vitest";

import { BLOG_CATEGORIES } from "./blog-categories";
import { BLOG_FIXTURES } from "./blog-fixtures";

describe("blog fixtures", () => {
  it("uses unique, URL-safe slugs", () => {
    const slugs = BLOG_FIXTURES.map((post) => post.slug);

    expect(new Set(slugs).size).toBe(slugs.length);

    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    }
  });

  it("assigns every post a known category", () => {
    for (const post of BLOG_FIXTURES) {
      expect(BLOG_CATEGORIES).toContain(post.category);
    }
  });

  it("has localized copy for every visible field", () => {
    for (const post of BLOG_FIXTURES) {
      expect(post.title.vi.trim()).not.toBe("");
      expect(post.title.en.trim()).not.toBe("");
      expect(post.excerpt.vi.trim()).not.toBe("");
      expect(post.excerpt.en.trim()).not.toBe("");
      expect(post.body.vi.length).toBeGreaterThan(0);
      expect(post.body.en.length).toBeGreaterThan(0);

      if (post.image) {
        expect(post.image.alt.vi.trim()).not.toBe("");
        expect(post.image.alt.en.trim()).not.toBe("");
      }
    }
  });

  it("gives every published post a date and cover image", () => {
    for (const post of BLOG_FIXTURES) {
      if ((post.status ?? "published") !== "published") {
        continue;
      }

      expect(post.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(post.image?.src.trim()).toBeTruthy();
    }
  });

  it("lists dated posts newest first", () => {
    const dates = BLOG_FIXTURES.flatMap((post) => (post.date ? [post.date] : []));

    expect(dates).toEqual([...dates].sort().reverse());
  });
});
