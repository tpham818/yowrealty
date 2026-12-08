import { ArrowRightIcon, CalendarIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { RemoteImage } from "@/components/media/remote-image";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatDate } from "@/lib/format/date";
import type { BlogPostPreview } from "@/types/blog";

export interface BlogCardProps {
  post: BlogPostPreview;
  locale: Locale;
}

/**
 * Blog card, styled to match the listing cards used on the search page: a
 * 16:9 cover, a 4–5 unit content pad and a single stretched link. The date
 * takes the place of the listing's price line.
 */
export function BlogCard({ post, locale }: BlogCardProps) {
  const t = useTranslations("blog.results");

  return (
    <Link
      href={`/blog/${post.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card text-left transition-shadow hover:shadow-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none motion-reduce:transition-none"
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
        <RemoteImage
          src={post.image.src}
          alt={post.image.alt[locale]}
          fill
          sizes="(min-width: 1280px) 30vw, (min-width: 1024px) 45vw, (min-width: 640px) 50vw, 100vw"
          className="transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
        <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-card/95 px-2.5 py-1 text-[11px] font-semibold text-ink shadow-sm backdrop-blur-sm">
          <CalendarIcon aria-hidden="true" className="size-3.5" />
          <time dateTime={post.date}>{formatDate(post.date, locale)}</time>
        </span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2 p-4 md:p-5">
        <h2 className="line-clamp-2 min-h-[2.75rem] text-base leading-snug font-medium text-ink">
          {post.title[locale]}
        </h2>

        <p className="line-clamp-3 text-sm text-muted-foreground">
          {post.excerpt[locale]}
        </p>

        <span className="mt-auto inline-flex items-center gap-1.5 pt-1 text-sm font-semibold text-ink transition-colors group-hover:text-highlight">
          {t("readMore")}
          <ArrowRightIcon
            aria-hidden="true"
            className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
          />
        </span>
      </div>
    </Link>
  );
}
