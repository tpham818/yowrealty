/** Cache tags shared by the data readers and the dashboard write hook. */
export const LISTINGS_TAG = "listings";

export function listingTag(slug: string): string {
  return `listing:${slug}`;
}
