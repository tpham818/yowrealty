import Link from "next/link";
import { EyeIcon } from "lucide-react";

import { ConfigNotice } from "@/components/admin/config-notice";
import { DeleteListingButton } from "@/components/admin/delete-listing-button";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { getAdminDictionary } from "@/lib/admin/locale";
import type { AdminMessages } from "@/lib/admin/messages";
import {
  getAdminRepository,
  isAdminDatabaseReady,
} from "@/lib/admin/repository";
import type {
  AdminListingFilters,
  AdminListingListItem,
  AdminListingStatus,
} from "@/lib/admin/types";
import { formatPriceShort, formatRentShort } from "@/lib/format/money";
import { cn } from "@/lib/utils";
import type { ListingKind } from "@/types/listing";

export const instant = false;

type SearchParams = Record<string, string | string[] | undefined>;

function single(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

function parseFilters(params: SearchParams): AdminListingFilters {
  const status = single(params.status);
  const kind = single(params.kind);
  const page = Number(single(params.page));

  return {
    q: single(params.q) || undefined,
    status:
      status === "draft" || status === "published" || status === "archived"
        ? status
        : "all",
    kind: kind === "sale" || kind === "rent" ? kind : "all",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

function listHref(filters: AdminListingFilters, page = filters.page): string {
  const params = new URLSearchParams();

  if (filters.q) params.set("q", filters.q);
  if (filters.status && filters.status !== "all") {
    params.set("status", filters.status);
  }
  if (filters.kind && filters.kind !== "all") params.set("kind", filters.kind);
  if (page && page > 1) params.set("page", String(page));

  const query = params.toString();

  return `/admin/listings${query ? `?${query}` : ""}`;
}

function priceLabel(item: AdminListingListItem, locale: "vi" | "en"): string {
  if (item.minPriceVnd === null && item.maxPriceVnd === null) {
    return "—";
  }

  const min = item.minPriceVnd ?? item.maxPriceVnd ?? 0;
  const max = item.maxPriceVnd ?? min;
  const format = item.kind === "rent" ? formatRentShort : formatPriceShort;

  return min === max
    ? format(min, locale)
    : `${format(min, locale)} – ${format(max, locale)}`;
}

function formatUpdated(iso: string, locale: "vi" | "en"): string {
  return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
    dateStyle: "medium",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(iso));
}

function previewLabel(item: AdminListingListItem, t: AdminMessages): string {
  return item.status === "published"
    ? t.publish.previewPublished
    : t.publish.previewDraft;
}

function statusFrom(
  value: AdminListingFilters["status"],
): AdminListingStatus | null {
  return value && value !== "all" ? value : null;
}

export default async function AdminListingsPage({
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
          {t.listings.title}
        </h1>
        <ConfigNotice message={t.common.databaseMissing} />
      </div>
    );
  }

  const page = await getAdminRepository().list(filters);
  const status = statusFrom(filters.status);
  const kind = (
    filters.kind && filters.kind !== "all" ? filters.kind : null
  ) as ListingKind | null;
  const from = page.total === 0 ? 0 : (page.page - 1) * page.pageSize + 1;
  const to = Math.min(page.page * page.pageSize, page.total);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">
            {t.listings.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.listings.subtitle}
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/listings/new">{t.listings.newListing}</Link>
        </Button>
      </div>

      <form
        method="get"
        className="grid gap-2 rounded-xl border border-border bg-card p-3 shadow-card sm:grid-cols-[minmax(0,1fr)_11rem_11rem_auto]"
      >
        <label className="sr-only" htmlFor="admin-search">
          {t.listings.searchPlaceholder}
        </label>
        <input
          id="admin-search"
          name="q"
          defaultValue={filters.q ?? ""}
          placeholder={t.listings.searchPlaceholder}
          className="min-h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />

        <label className="sr-only" htmlFor="admin-status">
          {t.listings.statusLabel}
        </label>
        <NativeSelect
          id="admin-status"
          name="status"
          defaultValue={status ?? "all"}
          className="min-h-9"
        >
          <option value="all">{t.listings.anyStatus}</option>
          <option value="draft">{t.listings.status.draft}</option>
          <option value="published">{t.listings.status.published}</option>
          <option value="archived">{t.listings.status.archived}</option>
        </NativeSelect>

        <label className="sr-only" htmlFor="admin-kind">
          {t.listings.kindLabel}
        </label>
        <NativeSelect
          id="admin-kind"
          name="kind"
          defaultValue={kind ?? "all"}
          className="min-h-9"
        >
          <option value="all">{t.listings.anyKind}</option>
          <option value="sale">{t.listings.kind.sale}</option>
          <option value="rent">{t.listings.kind.rent}</option>
        </NativeSelect>

        <div className="flex gap-2">
          <Button type="submit" className="min-h-9">
            {t.listings.search}
          </Button>
          {filters.q || status || kind ? (
            <Button asChild variant="ghost" className="min-h-9">
              <Link href="/admin/listings">{t.listings.clear}</Link>
            </Button>
          ) : null}
        </div>
      </form>

      {page.items.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center shadow-card">
          <p className="text-sm text-muted-foreground">
            {filters.q || status || kind
              ? t.listings.emptyFiltered
              : t.listings.empty}
          </p>
          <Button asChild className="mt-4">
            <Link href="/admin/listings/new">{t.listings.newListing}</Link>
          </Button>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-card">
            <table className="w-full min-w-[48rem] border-collapse text-sm">
              <caption className="sr-only">{t.listings.title}</caption>
              <thead>
                <tr className="border-b border-border bg-muted/60 text-left">
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t.listings.columns.title}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t.listings.columns.status}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t.listings.columns.kind}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t.listings.columns.price}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t.listings.columns.images}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t.listings.columns.updated}
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    {t.listings.columns.actions}
                  </th>
                </tr>
              </thead>
              <tbody>
                {page.items.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-border/70 last:border-0 hover:bg-muted/40"
                  >
                    <td className="max-w-[22rem] px-3 py-2.5">
                      <Link
                        href={`/admin/listings/${item.id}`}
                        className={cn(
                          "block truncate font-medium text-ink underline-offset-4 hover:underline",
                          !item.titleVi && !item.titleEn && "italic",
                        )}
                      >
                        {locale === "vi"
                          ? item.titleVi || item.titleEn || t.editor.untitled
                          : item.titleEn || item.titleVi || t.editor.untitled}
                      </Link>
                      <span className="block truncate font-mono text-xs text-muted-foreground">
                        {item.slug}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge
                          status={item.status}
                          label={t.listings.status[item.status]}
                        />
                        {item.featured ? (
                          <span className="text-[11px] font-semibold text-highlight">
                            {t.listings.featured}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">
                      {t.listings.kind[item.kind]}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap tabular-nums">
                      {priceLabel(item, locale)}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums">
                      {item.imageCount}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground">
                      {formatUpdated(item.updatedAt, locale)}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <Button asChild variant="ghost" size="icon-sm">
                          <Link
                            href={`/admin/listings/${item.id}/preview`}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={previewLabel(item, t)}
                            title={previewLabel(item, t)}
                          >
                            <EyeIcon aria-hidden="true" />
                          </Link>
                        </Button>
                        <DeleteListingButton
                          listingId={item.id}
                          status={item.status}
                          t={t}
                          returnTo={listHref(filters, page.page)}
                          compact
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <p className="text-muted-foreground tabular-nums">
              {t.listings.showing
                .replace("{from}", String(from))
                .replace("{to}", String(to))
                .replace("{total}", String(page.total))}
            </p>

            <div className="flex items-center gap-2">
              {page.page > 1 ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={listHref(filters, page.page - 1)}>
                    {t.common.previous}
                  </Link>
                </Button>
              ) : (
                <Button variant="outline" size="sm" disabled>
                  {t.common.previous}
                </Button>
              )}

              <span className="text-xs text-muted-foreground tabular-nums">
                {t.common.page} {page.page} {t.common.of} {page.totalPages}
              </span>

              {page.page < page.totalPages ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={listHref(filters, page.page + 1)}>
                    {t.common.next}
                  </Link>
                </Button>
              ) : (
                <Button variant="outline" size="sm" disabled>
                  {t.common.next}
                </Button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
