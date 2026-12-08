import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import type { BlogCategory } from "@/lib/data/blog-categories";
import type { BlogPost, BlogPostPreview } from "@/types/blog";

import { BLOG_TAG, blogTag } from "./cache";
import {
  getPublishedBlogPostBySlug,
  getPublishedBlogPosts,
  getPublishedBlogSlugs,
  getRelatedBlogPosts,
} from "./repository";

const BLOG_CACHE_LIFE = {
  stale: 30,
  revalidate: 60,
  expire: 300,
} as const;

export async function getPublishedBlogPostsCached(): Promise<BlogPost[]> {
  "use cache";
  cacheLife(BLOG_CACHE_LIFE);
  cacheTag(BLOG_TAG);

  return getPublishedBlogPosts();
}

export async function getPublishedBlogPostBySlugCached(
  slug: string,
): Promise<BlogPost | null> {
  "use cache";
  cacheLife(BLOG_CACHE_LIFE);
  cacheTag(BLOG_TAG, blogTag(slug));

  return getPublishedBlogPostBySlug(slug);
}

export async function getRelatedBlogPostsCached(
  slug: string,
  category: BlogCategory,
  limit = 3,
): Promise<BlogPostPreview[]> {
  "use cache";
  cacheLife(BLOG_CACHE_LIFE);
  cacheTag(BLOG_TAG, blogTag(slug));

  return getRelatedBlogPosts(slug, category, limit);
}

export async function getPublishedBlogSlugsCached(): Promise<string[]> {
  "use cache";
  cacheLife(BLOG_CACHE_LIFE);
  cacheTag(BLOG_TAG);

  return getPublishedBlogSlugs();
}
