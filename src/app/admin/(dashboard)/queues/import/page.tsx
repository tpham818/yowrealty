import Link from "next/link";

import {
  archiveImportedAction,
  markPostReviewedAction,
  markReviewedAction,
} from "@/app/admin/actions/imports";
import { ConfigNotice } from "@/components/admin/config-notice";
import type { ImportQueuePost } from "@/lib/admin/import-repository";
import { getImportQueue } from "@/lib/admin/import-repository";
import { getAdminDictionary } from "@/lib/admin/locale";
import type { AdminMessages } from "@/lib/admin/messages";
import { isDatabaseConfigured } from "@/lib/db/client";
import { cn } from "@/lib/utils";

export const instant = false;

function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "warn" | "danger";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold",
        tone === "neutral" && "bg-accent text-muted-foreground",
        tone === "warn" && "bg-amber-100 text-amber-900",
        tone === "danger" && "bg-red-100 text-red-900",
      )}
    >
      {children}
    </span>
  );
}

function listingTone(listing: {
  needsLocationReview: boolean;
  locationConfidence: string;
  outsideArea: boolean;
}) {
  if (listing.outsideArea) return "neutral" as const;
  if (listing.needsLocationReview || listing.locationConfidence !== "high") {
    return "warn" as const;
  }
  return "neutral" as const;
}

function PostList({
  posts,
  empty,
  dateFormat,
  t,
  linkToListing = false,
}: {
  posts: ImportQueuePost[];
  empty: string;
  dateFormat: Intl.DateTimeFormat;
  t: AdminMessages;
  linkToListing?: boolean;
}) {
  if (posts.length === 0) {
    return <p className="text-sm text-muted-foreground">{empty}</p>;
  }

  return (
    <ul className="space-y-2">
      {posts.map((post) => (
        <li
          key={post.id}
          className="rounded-xl border border-border bg-card p-4 shadow-card"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink">
                {post.street ?? post.externalPostId}
                {post.districtId ? ` · ${post.districtId}` : ""}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {dateFormat.format(post.postedAt)} · {post.locationConfidence}
                {post.duplicateScore !== null
                  ? ` · dup ${post.duplicateScore.toFixed(2)}`
                  : ""}
              </p>
              <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">
                {post.rawText.slice(0, 320)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {!linkToListing ? (
                <form action={markPostReviewedAction}>
                  <input type="hidden" name="id" value={post.id} />
                  <button
                    type="submit"
                    className="rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-ink hover:bg-accent"
                  >
                    {t.importQueue.markReviewed}
                  </button>
                </form>
              ) : null}
              {linkToListing && post.listingId ? (
                <Link
                  href={`/admin/listings/${post.listingId}`}
                  className="rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-ink hover:bg-accent"
                >
                  {t.importQueue.view}
                </Link>
              ) : null}
              {post.sourceUrl ? (
                <a
                  href={post.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-ink hover:bg-accent"
                >
                  {t.importQueue.source}
                </a>
              ) : null}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function ImportQueuePage() {
  const { locale, t } = await getAdminDictionary();

  if (!isDatabaseConfigured()) {
    return (
      <div className="space-y-6">
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t.importQueue.title}
        </h1>
        <ConfigNotice message={t.importQueue.needsSetup} />
      </div>
    );
  }

  const queue = await getImportQueue();
  const localPosts = queue.posts.filter(
    (post) => post.extracted.outsideArea !== true,
  );
  const outsidePosts = queue.posts.filter(
    (post) => post.extracted.outsideArea === true,
  );
  const dateFormat = new Intl.DateTimeFormat(
    locale === "vi" ? "vi-VN" : "en-GB",
    { dateStyle: "medium", timeStyle: "short" },
  );

  return (
    <div className="space-y-10">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t.importQueue.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t.importQueue.subtitle}
        </p>
      </div>

      <dl className="grid gap-3 sm:grid-cols-3">
        {[
          [t.importQueue.published, queue.counts.published],
          [t.importQueue.drafts, queue.counts.drafts],
          [t.importQueue.posts, queue.counts.posts],
        ].map(([label, value]) => (
          <div
            key={String(label)}
            className="rounded-xl border border-border bg-card p-4 shadow-card"
          >
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-display text-2xl font-semibold tabular-nums">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-ink">
          {t.importQueue.published}
        </h2>
        {queue.published.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.importQueue.empty}</p>
        ) : (
          <ul className="space-y-2">
            {queue.published.map((listing) => (
              <li
                key={listing.id}
                className="rounded-xl border border-border bg-card p-4 shadow-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/listings/${listing.id}`}
                      className="font-medium text-ink underline-offset-2 hover:underline"
                    >
                      {listing.titleVi}
                    </Link>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {listing.slug} · {listing.districtId} ·{" "}
                      {dateFormat.format(listing.createdAt)}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {listing.needsLocationReview ? (
                        <Badge tone="warn">
                          {t.importQueue.locationReview}
                        </Badge>
                      ) : null}
                      {listing.outsideArea ? (
                        <Badge>{t.importQueue.outside}</Badge>
                      ) : null}
                      {listing.extractionConfidence !== null &&
                      listing.extractionConfidence < 0.6 ? (
                        <Badge tone="warn">{t.importQueue.lowConfidence}</Badge>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <form action={markReviewedAction}>
                      <input type="hidden" name="id" value={listing.id} />
                      <button
                        type="submit"
                        className="rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-ink hover:bg-accent"
                      >
                        {t.importQueue.markReviewed}
                      </button>
                    </form>
                    <form action={archiveImportedAction}>
                      <input type="hidden" name="id" value={listing.id} />
                      <button
                        type="submit"
                        className="rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-900 hover:bg-red-100"
                      >
                        {t.importQueue.archive}
                      </button>
                    </form>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-ink">
          {t.importQueue.drafts}
        </h2>
        {queue.drafts.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.importQueue.empty}</p>
        ) : (
          <ul className="space-y-2">
            {queue.drafts.map((listing) => (
              <li
                key={listing.id}
                className="rounded-xl border border-border bg-card p-4 shadow-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/listings/${listing.id}`}
                      className="font-medium text-ink underline-offset-2 hover:underline"
                    >
                      {listing.titleVi}
                    </Link>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {listing.slug} · {listing.districtId} ·{" "}
                      {dateFormat.format(listing.createdAt)}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge tone={listingTone(listing)}>
                        {listing.needsLocationReview
                          ? t.importQueue.locationReview
                          : t.importQueue.postOnly}
                      </Badge>
                      {listing.outsideArea ? (
                        <Badge>{t.importQueue.outside}</Badge>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <form action={markReviewedAction}>
                      <input type="hidden" name="id" value={listing.id} />
                      <button
                        type="submit"
                        className="rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-ink hover:bg-accent"
                      >
                        {t.importQueue.markReviewed}
                      </button>
                    </form>
                    <form action={archiveImportedAction}>
                      <input type="hidden" name="id" value={listing.id} />
                      <button
                        type="submit"
                        className="rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-900 hover:bg-red-100"
                      >
                        {t.importQueue.archive}
                      </button>
                    </form>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-ink">
          {t.importQueue.duplicates}
        </h2>
        <PostList
          posts={queue.duplicates}
          empty={t.importQueue.empty}
          dateFormat={dateFormat}
          t={t}
          linkToListing
        />
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-ink">
          {t.importQueue.posts}
        </h2>
        <PostList
          posts={localPosts}
          empty={t.importQueue.empty}
          dateFormat={dateFormat}
          t={t}
        />
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-ink">
          {t.importQueue.outside}
        </h2>
        <PostList
          posts={outsidePosts}
          empty={t.importQueue.empty}
          dateFormat={dateFormat}
          t={t}
        />
      </section>
    </div>
  );
}
