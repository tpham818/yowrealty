/** Cache tags shared by public blog reads and the admin write hook. */
export const BLOG_TAG = "blog";

export function blogTag(slug: string): string {
  return `blog:${slug}`;
}
