/**
 * Import the committed blog cover sources into R2.
 *
 *   BLOG_IMPORT_DIRECT_URL=postgres://yow:yow@127.0.0.1:5433/yowrealty \
 *     npm run media:import-blog
 *
 * Run `db:seed` first so the `blog_posts` rows exist. The script writes public
 * derivatives to `blog/`, the private original to `originals/blog/<hash>` and
 * updates each row's `cover_image_url` to the derivative key. It is idempotent:
 * content-addressed keys are overwritten with identical bytes.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";

import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { BLOG_FIXTURES } from "../src/lib/data/blog-fixtures";
import {
  mediaContentHash,
  processPhoto,
} from "../src/lib/media/photo-processing";
import {
  detectImageContentType,
  isMediaStorageConfigured,
  putOriginalObject,
  putPublicObject,
} from "../src/lib/media/r2";
import * as schema from "../src/lib/db/schema";

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // Optional; CI can inject env vars directly.
  }
}

const connectionString =
  process.env.BLOG_IMPORT_DIRECT_URL?.trim() ??
  process.env.DIRECT_URL?.trim() ??
  process.env.DATABASE_URL?.trim();

if (!connectionString) {
  console.error(
    "BLOG_IMPORT_DIRECT_URL, DIRECT_URL or DATABASE_URL must be set to import blog media.",
  );
  process.exit(1);
}

if (!isMediaStorageConfigured()) {
  console.error("R2 must be configured to import blog media.");
  process.exit(1);
}

async function main(): Promise<void> {
  const pool = new Pool({ connectionString });
  const db = drizzle(pool, { schema });

  try {
    for (const fixture of BLOG_FIXTURES) {
      // Draft fixtures have no cover until the team generates one.
      const image = fixture.image;

      if (!image) {
        continue;
      }

      const sourcePath = path.resolve(image.source);
      let bytes: Uint8Array;

      try {
        bytes = new Uint8Array(await readFile(sourcePath));
      } catch {
        console.warn(`Skipping missing source: ${sourcePath}`);
        continue;
      }

      const contentType = detectImageContentType(bytes);

      if (!contentType) {
        console.warn(`Skipping unsupported image: ${sourcePath}`);
        continue;
      }

      const processed = await processPhoto(bytes, { prefix: "blog" });

      for (const derivative of processed.derivatives) {
        await putPublicObject(
          derivative.key,
          derivative.body,
          derivative.contentType,
        );
      }

      const hash = mediaContentHash(bytes);

      await putOriginalObject(`originals/blog/${hash}`, bytes, contentType);

      const updated = await db
        .update(schema.blogPosts)
        .set({ coverImageUrl: processed.storageKey })
        .where(eq(schema.blogPosts.slug, fixture.slug))
        .returning({ id: schema.blogPosts.id });

      if (updated.length === 0) {
        console.warn(
          `No blog_posts row for "${fixture.slug}"; run db:seed first.`,
        );
      }

      console.log(`${fixture.slug} -> ${processed.storageKey}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
