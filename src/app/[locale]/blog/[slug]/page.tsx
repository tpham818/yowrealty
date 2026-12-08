import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, ArrowRightIcon, CalendarIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { MarkdownContent } from "@/components/blog/markdown-content";
import { RemoteImage } from "@/components/media/remote-image";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { resolveLocale } from "@/i18n/resolve-locale";
import {
  getPublishedBlogPostBySlugCached,
  getRelatedBlogPostsCached,
} from "@/lib/blog/queries";
import type { BlogCategory } from "@/lib/data/blog-categories";
import { formatDate } from "@/lib/format/date";
import { buildMetadata } from "@/lib/seo/metadata";

// Article pages are a blocking SEO surface. Without this, Cache Components
// refuses to prerender the shared header/footer's `usePathname()` hook.
export const instant = false;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/blog/[slug]">): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = resolveLocale(rawLocale);
  const post = await getPublishedBlogPostBySlugCached(slug);

  if (!post) {
    return {};
  }

  return buildMetadata({
    locale,
    title: post.title[locale],
    description: post.excerpt[locale],
    path: `/blog/${post.slug}`,
    image: {
      url: post.image.src,
      alt: post.image.alt[locale],
    },
  });
}

export default async function BlogPostPage({
  params,
}: PageProps<"/[locale]/blog/[slug]">) {
  const { locale: rawLocale, slug } = await params;
  const locale = resolveLocale(rawLocale);
  const post = await getPublishedBlogPostBySlugCached(slug);

  if (!post) {
    notFound();
  }

  const [t, related] = await Promise.all([
    getTranslations({ locale, namespace: "blog" }),
    getRelatedBlogPostsCached(post.slug, post.category, 3),
  ]);
  const labels = {
    travel: t("categories.travel"),
    market: t("categories.market"),
    urban: t("categories.urban"),
    living: t("categories.living"),
    legal: t("categories.legal"),
    news: t("categories.news"),
    projects: t("categories.projects"),
  } satisfies Record<BlogCategory, string>;

  return (
    <article className="flex-1 bg-background">
      <div className="mx-auto w-full max-w-page px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 rounded-sm text-sm font-semibold text-ink underline decoration-highlight decoration-2 underline-offset-4 transition-colors hover:text-highlight focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          <ArrowLeftIcon aria-hidden="true" className="size-4" />
          {t("article.back")}
        </Link>

        <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0">
            <header className="max-w-3xl space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="rounded-full bg-accent px-2.5 py-1 font-semibold text-accent-foreground">
                  {labels[post.category]}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarIcon aria-hidden="true" className="size-3.5" />
                  <time dateTime={post.date}>
                    {formatDate(post.date, locale)}
                  </time>
                </span>
              </div>

              <h1 className="font-display text-title font-semibold text-balance text-ink sm:text-4xl lg:text-5xl">
                {post.title[locale]}
              </h1>

              <p className="text-lg leading-relaxed text-muted-foreground">
                {post.excerpt[locale]}
              </p>
            </header>

            <div className="mt-8 overflow-hidden rounded-2xl border border-border bg-card">
              <div className="relative h-[240px] w-full sm:h-[320px] lg:h-[380px]">
                <RemoteImage
                  src={post.image.src}
                  alt={post.image.alt[locale]}
                  fill
                  sizes="(min-width: 1280px) 832px, 100vw"
                  priority
                />
              </div>
            </div>

            <MarkdownContent
              markdown={post.body[locale]}
              className="mt-8 max-w-3xl"
            />
          </div>

          <aside className="space-y-6 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start">
            <section
              aria-labelledby="article-details-heading"
              className="rounded-xl border border-border bg-card p-5"
            >
              <h2
                id="article-details-heading"
                className="font-display text-base font-semibold text-ink"
              >
                {t("article.details")}
              </h2>
              <dl className="mt-3 space-y-3 text-sm">
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {t("article.category")}
                  </dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {labels[post.category]}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {t("article.published")}
                  </dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    <time dateTime={post.date}>
                      {formatDate(post.date, locale)}
                    </time>
                  </dd>
                </div>
              </dl>
            </section>

            {related.length > 0 ? (
              <section
                aria-labelledby="related-heading"
                className="rounded-xl border border-border bg-card p-5"
              >
                <h2
                  id="related-heading"
                  className="font-display text-base font-semibold text-ink"
                >
                  {t("article.more")}
                </h2>
                <ul className="mt-4 space-y-4">
                  {related.map((item) => (
                    <li key={item.slug}>
                      <Link
                        href={`/blog/${item.slug}`}
                        className="group flex gap-3 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                      >
                        <span className="relative size-16 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                          <RemoteImage
                            src={item.image.src}
                            alt={item.image.alt[locale]}
                            fill
                            sizes="64px"
                            className="transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
                          />
                        </span>
                        <span className="min-w-0">
                          <span className="line-clamp-2 text-sm font-medium text-ink transition-colors group-hover:text-highlight">
                            {item.title[locale]}
                          </span>
                          <span className="mt-1 block text-xs text-muted-foreground">
                            {formatDate(item.date, locale)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section className="rounded-xl bg-brand p-5 text-brand-foreground">
              <h2 className="font-display text-lg font-semibold">
                {t("article.ctaTitle")}
              </h2>
              <p className="mt-1 text-sm text-brand-foreground/80">
                {t("article.ctaDescription")}
              </p>
              <Button
                asChild
                className="mt-4 w-full bg-brand-foreground font-semibold text-brand hover:bg-brand-foreground/90"
              >
                <Link href="/contact">
                  {t("article.ctaButton")}
                  <ArrowRightIcon aria-hidden="true" />
                </Link>
              </Button>
            </section>
          </aside>
        </div>
      </div>
    </article>
  );
}
