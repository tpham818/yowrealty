/**
 * Category taxonomy shared by the blog index (client) and the article routes
 * (server). Keeping this separate from the post content means the client
 * bundle never imports the article bodies.
 */
export const BLOG_CATEGORIES = [
  "travel",
  "market",
  "urban",
  "living",
  "legal",
  "news",
  "projects",
] as const;

export type BlogCategory = (typeof BLOG_CATEGORIES)[number];

export const BLOG_CATEGORY_LABEL_KEYS = {
  travel: "categories.travel",
  market: "categories.market",
  urban: "categories.urban",
  living: "categories.living",
  legal: "categories.legal",
  news: "categories.news",
  projects: "categories.projects",
} as const satisfies Record<BlogCategory, string>;
