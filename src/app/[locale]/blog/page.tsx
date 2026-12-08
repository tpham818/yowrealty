import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { BlogExplorer } from "@/components/blog/blog-explorer";
import { BlogHero } from "@/components/blog/blog-hero";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getPublishedBlogPostsCached } from "@/lib/blog/queries";
import { toBlogPostPreview } from "@/lib/blog/repository";
import { buildMetadata } from "@/lib/seo/metadata";

// The index reads published posts from Postgres. Treat it as a blocking SEO
// route so Cache Components does not try to prerender a database query into
// the shared shell.
export const instant = false;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/blog">): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);
  const seo = await getTranslations({ locale, namespace: "seo" });

  return buildMetadata({
    locale,
    title: seo("blogTitle"),
    description: seo("blogDescription"),
    path: "/blog",
  });
}

export default async function BlogPage({
  params,
}: PageProps<"/[locale]/blog">) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);
  const [footer, posts] = await Promise.all([
    getTranslations({ locale, namespace: "footer" }),
    getPublishedBlogPostsCached(),
  ]);
  const previews = posts.map(toBlogPostPreview);

  return (
    <>
      <BlogHero locale={locale} />

      <section className="bg-background">
        <div className="mx-auto w-full max-w-page px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          <BlogExplorer
            posts={previews}
            locale={locale}
            subscribeEmail={footer("email")}
          />
        </div>
      </section>
    </>
  );
}
