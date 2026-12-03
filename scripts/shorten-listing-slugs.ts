/**
 * Shorten listing slugs that exceed a maximum length.
 *
 *   npm run db:shorten-slugs -- --max=80 --dry-run
 *   npm run db:shorten-slugs -- --max=80 --apply
 *
 * Slugs are the public URL identifier, so this only touches rows that already
 * exceed the limit. Collisions are resolved with `-2`, `-3`, ... suffixes and
 * the whole update runs in one transaction. The materialized summary view is
 * refreshed because it stores the slug for public queries.
 *
 * Uses `DIRECT_URL` (or `DATABASE_URL`) over TCP, like the seed and migrations.
 */
import { Pool } from "pg";

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // Optional; CI/deployed environments inject variables directly.
  }
}

const DEFAULT_MAX = 80;
const MIN_MAX = 20;
const MAX_MAX = 200;

function argumentValue(name: string): string | undefined {
  const prefix = `--${name}=`;

  return process.argv
    .find((argument) => argument.startsWith(prefix))
    ?.slice(prefix.length);
}

const apply = process.argv.includes("--apply");
const dryRun = process.argv.includes("--dry-run");
const rawMax = Number(argumentValue("max") ?? DEFAULT_MAX);

if (!Number.isInteger(rawMax) || rawMax < MIN_MAX || rawMax > MAX_MAX) {
  console.error(`--max must be an integer between ${MIN_MAX} and ${MAX_MAX}.`);
  process.exit(1);
}

if (apply && dryRun) {
  console.error("Use either --apply or --dry-run, not both.");
  process.exit(1);
}

if (!apply && !dryRun) {
  console.error(
    "Refusing to change slugs without --apply. Re-run with --dry-run first, " +
      "then --apply.",
  );
  process.exit(1);
}

const connectionString =
  process.env.DIRECT_URL?.trim() ?? process.env.DATABASE_URL?.trim();

if (!connectionString) {
  console.error("DATABASE_URL or DIRECT_URL must be set to shorten slugs.");
  process.exit(1);
}

interface ListingSlug {
  id: string;
  slug: string;
}

function shorten(
  value: string,
  max: number,
  taken: ReadonlySet<string>,
): string {
  const clipped = value.slice(0, max);
  const boundary = clipped.lastIndexOf("-");
  // Prefer a word boundary when it leaves a useful prefix; otherwise hard-cut.
  const trimmed = (
    boundary > 20 ? clipped.slice(0, boundary) : clipped
  ).replace(/-+$/g, "");
  const base = trimmed || "listing";

  if (!taken.has(base)) {
    return base;
  }

  for (let suffix = 2; suffix < 10_000; suffix += 1) {
    const tail = `-${suffix}`;
    const candidate = `${base.slice(0, Math.max(1, max - tail.length)).replace(/-+$/g, "")}${tail}`;

    if (!taken.has(candidate)) {
      return candidate;
    }
  }

  throw new Error(`Could not allocate a unique slug for "${value}".`);
}

async function main(): Promise<void> {
  const pool = new Pool({ connectionString });
  const client = await pool.connect();

  try {
    const all = await client.query<{ slug: string }>(
      "select slug from listings",
    );
    const taken = new Set(all.rows.map((row) => row.slug));
    const long = await client.query<ListingSlug>(
      `select id, slug from listings
       where char_length(slug) > $1
       order by char_length(slug) desc, slug`,
      [rawMax],
    );

    if (long.rows.length === 0) {
      console.log(`No slugs exceed ${rawMax} characters.`);
      return;
    }

    const changes: { id: string; from: string; to: string }[] = [];

    for (const row of long.rows) {
      taken.delete(row.slug);
      const to = shorten(row.slug, rawMax, taken);
      taken.add(to);
      changes.push({ id: row.id, from: row.slug, to });
    }

    for (const change of changes) {
      console.log(`${change.from} -> ${change.to}`);
    }

    if (dryRun) {
      console.log(
        `\nDry run: ${changes.length} slug(s) would be shortened to <= ${rawMax} characters.`,
      );
      return;
    }

    await client.query("BEGIN");

    try {
      for (const change of changes) {
        await client.query(
          "update listings set slug = $1, updated_at = now() where id = $2",
          [change.to, change.id],
        );
      }

      await client.query("REFRESH MATERIALIZED VIEW listing_summary");
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }

    console.log(
      `\nShortened ${changes.length} slug(s) to <= ${rawMax} characters.`,
    );
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
