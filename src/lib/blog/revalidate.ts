import "server-only";

import { revalidatePath, revalidateTag } from "next/cache";

import { routing } from "@/i18n/routing";

import { BLOG_TAG, blogTag } from "./cache";

export interface RevalidateBlogOptions {
  /** Slug whose detail page and tag should be refreshed. */
  slug?: string;
}

/**
 * Invalidate public blog reads after a dashboard write.
 *
 * The index and article pages are cached by tag, so publishing, unpublishing
 * or editing a post only needs to expire that tag and revalidate the affected
 * localized routes.
 */
export async function revalidateBlog(
  options: RevalidateBlogOptions = {},
): Promise<void> {
  revalidateTag(BLOG_TAG, "max");

  if (options.slug) {
    revalidateTag(blogTag(options.slug), "max");
  }

  revalidatePath("/sitemap.xml");

  for (const locale of routing.locales) {
    revalidatePath(`/${locale}/blog`);

    if (options.slug) {
      revalidatePath(`/${locale}/blog/${options.slug}`);
    }
  }
}
