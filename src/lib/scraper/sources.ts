import type { ListingKind } from "./types";

/**
 * Scrape sources are a code constant, not a table (YOW-0026).
 *
 * `id` is the admin-facing key; `group_id` is the Facebook group id used in the
 * URL and in `listing_posts.source_group_id`.
 */
export interface ScrapeSource {
  id: string;
  name: string;
  groupId: string;
  url: string;
  defaultKind: ListingKind;
  enabled: boolean;
}

export const SCRAPE_SOURCES: readonly ScrapeSource[] = [
  {
    id: "facebook:203559903815711",
    name: "Apartments, Houses, Villas Rental in Da Nang – Hoi An Expats",
    groupId: "203559903815711",
    url: "https://www.facebook.com/groups/203559903815711",
    defaultKind: "rent",
    enabled: true,
  },
  {
    id: "facebook:366245597210651",
    name: "Apartments for rent in Da Nang",
    groupId: "366245597210651",
    url: "https://www.facebook.com/groups/366245597210651",
    defaultKind: "rent",
    enabled: true,
  },
] as const;

export function enabledScrapeSources(): ScrapeSource[] {
  return SCRAPE_SOURCES.filter((source) => source.enabled);
}

export function getScrapeSource(id: string): ScrapeSource | null {
  return SCRAPE_SOURCES.find((source) => source.id === id) ?? null;
}
