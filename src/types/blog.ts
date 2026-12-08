import type { BlogCategory } from "@/lib/data/blog-categories";

export interface LocalizedText {
  vi: string;
  en: string;
}

export type BlogStatus = "draft" | "published" | "archived";

/** Public blog post, shaped for the index, cards and article page. */
export interface BlogPost {
  id: string;
  slug: string;
  category: BlogCategory;
  status: BlogStatus;
  title: LocalizedText;
  excerpt: LocalizedText;
  /** Markdown source. */
  body: LocalizedText;
  image: {
    src: string;
    alt: LocalizedText;
  };
  /** Publication date (`YYYY-MM-DD`) used by cards and article metadata. */
  date: string;
  updatedAt: string;
}

/** Card/index fields only; article bodies stay on the detail page. */
export type BlogPostPreview = Omit<BlogPost, "body">;
