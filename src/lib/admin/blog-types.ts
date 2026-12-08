import type { BlogCategory } from "@/lib/data/blog-categories";
import type { BlogStatus } from "@/types/blog";

/** Dashboard domain model for Blog & Insights. */

export type AdminBlogStatus = BlogStatus;

export interface AdminBlogPost {
  id: string;
  slug: string;
  category: BlogCategory;
  status: AdminBlogStatus;
  titleVi: string;
  titleEn: string;
  excerptVi: string;
  excerptEn: string;
  bodyVi: string;
  bodyEn: string;
  coverImageUrl: string;
  coverAltVi: string;
  coverAltEn: string;
  /** Calendar date in Da Nang (`YYYY-MM-DD`). */
  publishedAt: string | null;
  archivedAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminBlogListItem {
  id: string;
  slug: string;
  titleVi: string;
  titleEn: string;
  category: BlogCategory;
  status: AdminBlogStatus;
  publishedAt: string | null;
  updatedAt: string;
}

export interface AdminBlogFilters {
  q?: string;
  status?: AdminBlogStatus | "all";
  category?: BlogCategory | "all";
  page?: number;
}

export interface AdminBlogPage {
  items: AdminBlogListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export type AdminBlogWriteResult =
  | { status: "ok"; post: AdminBlogPost }
  | { status: "conflict" }
  | { status: "notFound" };
