import Link from "next/link";
import { EyeIcon, PlusIcon } from "lucide-react";

import { ConfigNotice } from "@/components/admin/config-notice";
import { DeleteBlogPostButton } from "@/components/admin/delete-blog-post-button";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { getAdminDictionary } from "@/lib/admin/locale";
import { getAdminBlogRepository } from "@/lib/admin/blog-repository";
import type { AdminBlogFilters, AdminBlogStatus } from "@/lib/admin/blog-types";
import { isAdminDatabaseReady } from "@/lib/admin/repository";
import { BLOG_CATEGORIES, type BlogCategory } from "@/lib/data/blog-categories";
import { formatDate } from "@/lib/format/date";

export const instant = false;

type SearchParams = Record<string, string | string[] | undefined>;

function single(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

function parseFilters(params: SearchParams): AdminBlogFilters {
  const status = single(params.status);
  const category = single(params.category);
  const page = Number(single(params.page));

  return {
    q: single(params.q) || undefined,
    status:
      status === "draft" || status === "published" || status === "archived"
        ? status
        : "all",
    category: (BLOG_CATEGORIES as readonly string[]).includes(category)
      ? (category as BlogCategory)
      : "all",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

function listHref(filters: AdminBlogFilters, page = filters.page): string {
  const params = new URLSearchParams();

  if (filters.q) params.set("q", filters.q);
  if (filters.status && filters.status !== "all") {
    params.set("status", filters.status);
  }
  if (filters.category && filters.category !== "all") {
    params.set("category", filters.category);
  }
  if (page && page > 1) params.set("page", String(page));

  const query = params.toString();

  return `/admin/blog${query ? `?${query}` : ""}`;
}

function statusFrom(value: AdminBlogFilters["status"]): AdminBlogStatus | null {
  return value && value !== "all" ? value : null;
}

function formatUpdated(iso: string, locale: "vi" | "en"): string {
  return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
    dateStyle: "medium",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(iso));
}

export default async function AdminBlogPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { locale, t } = await getAdminDictionary();
  const filters = parseFilters(await searchParams);

  if (!isAdminDatabaseReady()) {
    return (
      <div className="space-y-6">
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t.blog.title}
        </h1>
        <ConfigNotice message={t.common.databaseMissing} />
      </div>
    );
  }

  const page = await getAdminBlogRepository().list(filters);
  const status = statusFrom(filters.status);
  const category =
    filters.category && filters.category !== "all" ? filters.category : null;
  const from = page.total === 0 ? 0 : (page.page - 1) * page.pageSize + 1;
  const to = Math.min(page.page * page.pageSize, page.total);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">
            {t.blog.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.blog.subtitle}
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/blog/new">
            <PlusIcon aria-hidden="true" />
            {t.blog.newPost}
          </Link>
        </Button>
      </div>

      <form
        method="get"
        className="grid gap-2 rounded-xl border border-border bg-card p-3 shadow-card sm:grid-cols-[minmax(0,1fr)_11rem_11rem_auto]"
      >
        <label className="sr-only" htmlFor="admin-blog-search">
          {t.blog.searchPlaceholder}
        </label>
        <input
          id="admin-blog-search"
          name="q"
          defaultValue={filters.q ?? ""}
          placeholder={t.blog.searchPlaceholder}
          className="min-h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />

        <label className="sr-only" htmlFor="admin-blog-status">
          {t.blog.statusLabel}
        </label>
        <NativeSelect
          id="admin-blog-status"
          name="status"
          defaultValue={status ?? "all"}
          className="min-h-9"
        >
          <option value="all">{t.blog.anyStatus}</option>
          <option value="draft">{t.blog.status.draft}</option>
          <option value="published">{t.blog.status.published}</option>
          <option value="archived">{t.blog.status.archived}</option>
        </NativeSelect>

        <label className="sr-only" htmlFor="admin-blog-category">
          {t.blog.categoryLabel}
        </label>
        <NativeSelect
          id="admin-blog-category"
          name="category"
          defaultValue={category ?? "all"}
          className="min-h-9"
        >
          <option value="all">{t.blog.anyCategory}</option>
          {BLOG_CATEGORIES.map((item) => (
            <option key={item} value={item}>
              {t.blog.categories[item]}
            </option>
          ))}
        </NativeSelect>

        <div className="flex gap-2">
          <Button type="submit" className="min-h-9">
            {t.blog.search}
          </Button>
          {filters.q || status || category ? (
            <Button asChild variant="ghost" className="min-h-9">
              <Link href="/admin/blog">{t.blog.clear}</Link>
            </Button>
          ) : null}
        </div>
      </form>

      {page.items.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center shadow-card">
          <p className="text-sm text-muted-foreground">
            {filters.q || status || category
              ? t.blog.emptyFiltered
              : t.blog.empty}
          </p>
          <Button asChild className="mt-4">
            <Link href="/admin/blog/new">{t.blog.newPost}</Link>
          </Button>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-card">
            <table className="w-full min-w-[52rem] border-collapse text-sm">
              <caption className="sr-only">{t.blog.title}</caption>
              <thead>
                <tr className="border-b border-border bg-muted/60 text-left">
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t.blog.columns.title}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t.blog.columns.status}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t.blog.columns.category}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t.blog.columns.published}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t.blog.columns.updated}
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    {t.blog.columns.actions}
                  </th>
                </tr>
              </thead>
              <tbody>
                {page.items.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-border/70 last:border-0 hover:bg-muted/40"
                  >
                    <td className="max-w-[26rem] px-3 py-2.5">
                      <Link
                        href={`/admin/blog/${item.id}`}
                        className="block truncate font-medium text-ink underline-offset-4 hover:underline"
                      >
                        {locale === "vi"
                          ? item.titleVi ||
                            item.titleEn ||
                            t.blog.editor.untitled
                          : item.titleEn ||
                            item.titleVi ||
                            t.blog.editor.untitled}
                      </Link>
                      <span className="block truncate font-mono text-xs text-muted-foreground">
                        {item.slug}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusBadge
                        status={item.status}
                        label={t.blog.status[item.status]}
                      />
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">
                      {t.blog.categories[item.category]}
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">
                      {item.publishedAt
                        ? formatDate(item.publishedAt, locale)
                        : t.common.none}
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">
                      {formatUpdated(item.updatedAt, locale)}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        {item.status === "published" ? (
                          <Button
                            asChild
                            variant="ghost"
                            size="icon-sm"
                            title={t.common.preview}
                          >
                            <a
                              href={`/${locale}/blog/${item.slug}`}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={t.common.preview}
                            >
                              <EyeIcon aria-hidden="true" />
                            </a>
                          </Button>
                        ) : null}
                        <Button asChild variant="outline" size="sm">
                          <Link href={`/admin/blog/${item.id}`}>
                            {t.common.edit}
                          </Link>
                        </Button>
                        <DeleteBlogPostButton
                          postId={item.id}
                          status={item.status}
                          t={t}
                          compact
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
            <p>
              {t.blog.showing
                .replace("{from}", String(from))
                .replace("{to}", String(to))
                .replace("{total}", String(page.total))}
            </p>
            {page.totalPages > 1 ? (
              <div className="flex gap-2">
                {page.page > 1 ? (
                  <Button asChild variant="outline" size="sm">
                    <Link href={listHref(filters, page.page - 1)}>
                      {t.common.previous}
                    </Link>
                  </Button>
                ) : null}
                {page.page < page.totalPages ? (
                  <Button asChild variant="outline" size="sm">
                    <Link href={listHref(filters, page.page + 1)}>
                      {t.common.next}
                    </Link>
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
