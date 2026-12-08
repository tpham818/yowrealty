import { z } from "zod";

import { BLOG_CATEGORIES, type BlogCategory } from "@/lib/data/blog-categories";

import { isHttpUrl, SLUG_PATTERN } from "./validation";

/**
 * Server-side validation for the blog editor.
 *
 * The same module is used by the Server Action and the client form, so drafts
 * and published posts agree on limits. Issues carry stable tokens that the
 * action localizes through the admin dictionary.
 */
export const BLOG_LIMITS = {
  title: 200,
  excerpt: 500,
  body: 100_000,
  coverUrl: 500,
  altText: 300,
  slug: 80,
} as const;

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const STORAGE_KEY_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/;

function isCoverSource(value: string): boolean {
  if (value === "" || value.startsWith("/") || isHttpUrl(value)) {
    return true;
  }

  return (
    STORAGE_KEY_PATTERN.test(value) &&
    !value.split("/").some((part) => part === ".." || part === ".")
  );
}

function isRealDate(value: string): boolean {
  if (!datePattern.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

const stringField = (max: number) => z.string().trim().max(max, "tooLong");

export const blogInputSchema = z.object({
  id: z.uuid().optional(),
  version: z.number().int().min(1),
  slug: z
    .string()
    .trim()
    .max(BLOG_LIMITS.slug, "tooLong")
    .refine((value) => value === "" || SLUG_PATTERN.test(value), "invalidSlug"),
  category: z.enum(
    [...BLOG_CATEGORIES] as [BlogCategory, ...BlogCategory[]],
    "invalidChoice",
  ),
  titleVi: stringField(BLOG_LIMITS.title),
  titleEn: stringField(BLOG_LIMITS.title),
  excerptVi: stringField(BLOG_LIMITS.excerpt),
  excerptEn: stringField(BLOG_LIMITS.excerpt),
  bodyVi: stringField(BLOG_LIMITS.body),
  bodyEn: stringField(BLOG_LIMITS.body),
  coverImageUrl: z
    .string()
    .trim()
    .max(BLOG_LIMITS.coverUrl, "tooLong")
    .refine(isCoverSource, "invalidUrl"),
  coverAltVi: stringField(BLOG_LIMITS.altText),
  coverAltEn: stringField(BLOG_LIMITS.altText),
  publishedAt: z
    .string()
    .refine((value) => value === "" || isRealDate(value), "invalidDate"),
});

export type BlogInput = z.infer<typeof blogInputSchema>;

function text(formData: FormData, name: string): string {
  const value = formData.get(name);

  return typeof value === "string" ? value : "";
}

export function parseBlogFormData(formData: FormData): unknown {
  return {
    id: text(formData, "id") || undefined,
    version: Number(text(formData, "version") || "1"),
    slug: text(formData, "slug"),
    category: text(formData, "category"),
    titleVi: text(formData, "titleVi"),
    titleEn: text(formData, "titleEn"),
    excerptVi: text(formData, "excerptVi"),
    excerptEn: text(formData, "excerptEn"),
    bodyVi: text(formData, "bodyVi"),
    bodyEn: text(formData, "bodyEn"),
    coverImageUrl: text(formData, "coverImageUrl"),
    coverAltVi: text(formData, "coverAltVi"),
    coverAltEn: text(formData, "coverAltEn"),
    publishedAt: text(formData, "publishedAt"),
  };
}

export type BlogPublishProblem =
  "slug" | "title" | "excerpt" | "body" | "cover" | "coverAlt";

function nonEmpty(...values: string[]): boolean {
  return values.every((value) => value.trim().length > 0);
}

/** Everything publishing requires. Pure so the editor and action agree. */
export function getBlogPublishProblems(
  input: Pick<
    BlogInput,
    | "titleVi"
    | "titleEn"
    | "excerptVi"
    | "excerptEn"
    | "bodyVi"
    | "bodyEn"
    | "coverImageUrl"
    | "coverAltVi"
    | "coverAltEn"
  >,
  slug: string,
): BlogPublishProblem[] {
  const problems: BlogPublishProblem[] = [];

  if (!SLUG_PATTERN.test(slug)) {
    problems.push("slug");
  }

  if (!nonEmpty(input.titleVi, input.titleEn)) {
    problems.push("title");
  }

  if (!nonEmpty(input.excerptVi, input.excerptEn)) {
    problems.push("excerpt");
  }

  if (!nonEmpty(input.bodyVi, input.bodyEn)) {
    problems.push("body");
  }

  if (!input.coverImageUrl.trim()) {
    problems.push("cover");
  }

  if (!nonEmpty(input.coverAltVi, input.coverAltEn)) {
    problems.push("coverAlt");
  }

  return problems;
}
