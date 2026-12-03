import type { Listing, ListingSort } from "@/types/listing";

/**
 * Cursor pagination for the results routes.
 *
 * A cursor is an opaque base64url JSON object containing the sort key and the
 * unique tie-breaker (`slug`). It is deliberately not documented as stable:
 * the UI only round-trips it through the URL.
 *
 * `trail` is a stack of previous cursors, also encoded, so "Previous page" can
 * work without keeping server state.
 */

export const RESULTS_PAGE_SIZE = 24;

export interface ListingPage {
  listings: Listing[];
  total: number;
  pageSize: number;
  /** Encoded cursor for the next page, or null on the last page. */
  nextCursor: string | null;
}

export interface ListingCursor {
  /** Sort by featured first (recommended only). */
  f: boolean;
  /** `listed_at` in epoch milliseconds. */
  t: number;
  /** Minimum price VND (price-asc). */
  p: number;
  /** Maximum price VND (price-desc). */
  x: number;
  /** Unique tie-breaker. */
  s: string;
}

function encodeJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

function decodeJson(value: string): unknown {
  try {
    return JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

export function encodeCursor(cursor: ListingCursor): string {
  return encodeJson(cursor);
}

export function decodeCursor(
  value: string | null | undefined,
): ListingCursor | null {
  if (!value) {
    return null;
  }

  const parsed = decodeJson(value);

  if (typeof parsed !== "object" || parsed === null) {
    return null;
  }

  const { f, t, p, x, s } = parsed as Record<string, unknown>;

  if (
    typeof f !== "boolean" ||
    typeof t !== "number" ||
    !Number.isFinite(t) ||
    typeof p !== "number" ||
    !Number.isFinite(p) ||
    typeof x !== "number" ||
    !Number.isFinite(x) ||
    typeof s !== "string" ||
    !s
  ) {
    return null;
  }

  return { f, t, p, x, s };
}

export function encodeCursorStack(cursors: readonly string[]): string {
  return encodeJson(cursors);
}

export function decodeCursorStack(value: string | null | undefined): string[] {
  if (!value) {
    return [];
  }

  const parsed = decodeJson(value);

  if (!Array.isArray(parsed)) {
    return [];
  }

  return parsed.filter(
    (entry): entry is string => typeof entry === "string" && entry.length > 0,
  );
}

/** Read a cursor/trail pair from route search params without trusting them. */
export function parsePagination(input: {
  cursor?: string | string[];
  trail?: string | string[];
}): { cursor: ListingCursor | null; trail: string[] } {
  const read = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] : value;

  return {
    cursor: decodeCursor(read(input.cursor)),
    trail: decodeCursorStack(read(input.trail)),
  };
}

/**
 * The trail to store when moving forward. The first page has no trail entry,
 * so pushing an absent cursor is a no-op.
 */
export function pushCursorTrail(
  trail: readonly string[],
  current: string | null,
): string[] {
  return current ? [...trail, current] : [...trail];
}

/**
 * 1-based number of the page currently in view.
 *
 * `trail` holds the cursors of the pages before the current one, so it does not
 * count the page being displayed. The first page has neither a trail nor a
 * cursor; every later page has a cursor, and pages after the second also have
 * at least one trail entry.
 */
export function currentPageNumber(
  trail: readonly string[],
  currentCursor: string | null,
): number {
  return currentCursor ? trail.length + 2 : 1;
}

/** Sort keys shared by the query builder and tests. */
export function cursorForSort(
  sort: ListingSort,
): keyof Pick<ListingCursor, "f" | "t" | "p" | "x"> {
  switch (sort) {
    case "newest":
      return "t";
    case "price-asc":
      return "p";
    case "price-desc":
      return "x";
    case "recommended":
      return "f";
  }
}
