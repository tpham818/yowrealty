/**
 * Slugs are ASCII (`^[a-z0-9-]+$`), so code-unit comparison is deterministic
 * and matches Postgres' `collate "C"`. Using `localeCompare` here would make
 * fixture order depend on the runtime's ICU data and drift from SQL.
 */
export function compareSlugs(a: string, b: string): number {
  if (a === b) {
    return 0;
  }

  return a < b ? -1 : 1;
}
