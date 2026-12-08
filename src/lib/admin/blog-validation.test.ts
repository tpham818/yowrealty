import { describe, expect, it } from "vitest";

import {
  blogInputSchema,
  getBlogPublishProblems,
  parseBlogFormData,
  type BlogInput,
} from "./blog-validation";

function validInput(overrides: Partial<BlogInput> = {}): BlogInput {
  return {
    version: 1,
    slug: "valid-post",
    category: "travel",
    titleVi: "Tiêu đề",
    titleEn: "Title",
    excerptVi: "Tóm tắt",
    excerptEn: "Excerpt",
    bodyVi: "Nội dung",
    bodyEn: "Body",
    coverImageUrl: "blog/0123456789abcdef-1200.avif",
    coverAltVi: "Ảnh",
    coverAltEn: "Image",
    publishedAt: "2026-12-08",
    ...overrides,
  };
}

describe("blog validation", () => {
  it("accepts a complete post", () => {
    expect(blogInputSchema.safeParse(validInput()).success).toBe(true);
  });

  it("accepts a media storage key for the cover", () => {
    expect(
      blogInputSchema.safeParse(
        validInput({ coverImageUrl: "blog/abc123-1200.avif" }),
      ).success,
    ).toBe(true);
  });

  it("rejects bad slugs, URLs and dates", () => {
    expect(
      blogInputSchema.safeParse(validInput({ slug: "Not A Slug" })).success,
    ).toBe(false);
    expect(
      blogInputSchema.safeParse(
        validInput({ coverImageUrl: "javascript:alert(1)" }),
      ).success,
    ).toBe(false);
    expect(
      blogInputSchema.safeParse(validInput({ publishedAt: "2026-02-31" }))
        .success,
    ).toBe(false);
  });

  it("reports every publish blocker", () => {
    const problems = getBlogPublishProblems(
      {
        titleVi: "",
        titleEn: "",
        excerptVi: "",
        excerptEn: "",
        bodyVi: "",
        bodyEn: "",
        coverImageUrl: "",
        coverAltVi: "",
        coverAltEn: "",
      },
      "",
    );

    expect(problems).toEqual([
      "slug",
      "title",
      "excerpt",
      "body",
      "cover",
      "coverAlt",
    ]);
  });

  it("passes a complete post through publish gating", () => {
    const input = validInput();

    expect(getBlogPublishProblems(input, input.slug)).toEqual([]);
  });

  it("parses the editor form shape", () => {
    const formData = new FormData();

    formData.set("version", "2");
    formData.set("slug", "form-post");
    formData.set("category", "market");
    formData.set("titleVi", "Tiêu đề");
    formData.set("titleEn", "Title");
    formData.set("excerptVi", "Tóm tắt");
    formData.set("excerptEn", "Excerpt");
    formData.set("bodyVi", "Nội dung");
    formData.set("bodyEn", "Body");
    formData.set("coverImageUrl", "blog/0123456789abcdef-1200.avif");
    formData.set("coverAltVi", "Ảnh");
    formData.set("coverAltEn", "Image");
    formData.set("publishedAt", "2026-12-08");

    const parsed = blogInputSchema.safeParse(parseBlogFormData(formData));

    expect(parsed.success).toBe(true);

    if (parsed.success) {
      expect(parsed.data.version).toBe(2);
      expect(parsed.data.category).toBe("market");
    }
  });
});
