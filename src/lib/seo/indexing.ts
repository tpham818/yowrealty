/**
 * Launch gate for search indexing. Metadata, sitemap and robots all read this
 * one flag so a preview or pre-launch deploy cannot be crawled by accident.
 */
export function isIndexingAllowed(): boolean {
  return process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true";
}
