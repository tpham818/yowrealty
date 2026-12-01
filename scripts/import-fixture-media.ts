/**
 * Import the fixture photo pool into R2 (local development helper).
 *
 * The seed stores temporary Unsplash URLs in `listing_images.external_url`.
 * This script downloads each unique photo, generates the same AVIF/WebP
 * derivatives as the admin uploader, uploads them, and repoints every matching
 * database row at the R2 keys.
 *
 *   npm run media:import-fixtures
 *   npm run media:import-fixtures -- --dry-run
 *   npm run media:import-fixtures -- --limit=1
 *
 * Requires `R2_*` and `DIRECT_URL` (or `DATABASE_URL`) in `.env.local`. Run it
 * after `npm run db:seed`; re-running after a reseed is safe.
 */
import { eq, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { IMAGES } from "../src/lib/data/images";
import { listingImages } from "../src/lib/db/schema";
import {
  compressOriginal,
  mediaContentHash,
  processPhoto,
} from "../src/lib/media/photo-processing";
import {
  isMediaStorageConfigured,
  putOriginalObject,
  putPublicObject,
} from "../src/lib/media/r2";

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // Optional; CI/deployed environments inject variables directly.
  }
}

const ORIGINALS_FOLDER = "fixtures";
const SOURCE_WIDTH = 2400;

interface FixtureSource {
  imageKey: string;
  url: string;
}

interface DownloadedImage {
  bytes: Uint8Array;
  contentType: string;
  extension: string;
}

const dryRun = process.argv.includes("--dry-run");
const limitArgument = process.argv.find((argument) =>
  argument.startsWith("--limit="),
);
const limit = limitArgument ? Number(limitArgument.split("=")[1]) : undefined;

function uniqueSources(): FixtureSource[] {
  const byUrl = new Map<string, FixtureSource>();

  for (const [imageKey, image] of Object.entries(IMAGES)) {
    if (!byUrl.has(image.url)) {
      byUrl.set(image.url, { imageKey, url: image.url });
    }
  }

  return [...byUrl.values()];
}

function sourceUrl(url: string): URL {
  const source = new URL(url);
  source.searchParams.set("w", String(SOURCE_WIDTH));
  source.searchParams.set("q", "90");
  source.searchParams.set("fm", "jpg");
  source.searchParams.delete("auto");

  return source;
}

async function download(url: string): Promise<DownloadedImage> {
  const response = await fetch(sourceUrl(url), {
    headers: { accept: "image/jpeg" },
  });

  if (!response.ok) {
    throw new Error(`download failed (${response.status})`);
  }

  const contentType =
    response.headers.get("content-type")?.split(";")[0]?.trim() ?? "image/jpeg";
  const extension =
    contentType === "image/png"
      ? "png"
      : contentType === "image/webp"
        ? "webp"
        : "jpg";

  return {
    bytes: new Uint8Array(await response.arrayBuffer()),
    contentType,
    extension,
  };
}

async function main(): Promise<void> {
  const sources = uniqueSources();
  const selected =
    limit && Number.isFinite(limit)
      ? sources.slice(0, Math.max(0, limit))
      : sources;

  if (selected.length === 0) {
    throw new Error("No fixture images found.");
  }

  if (!dryRun && !isMediaStorageConfigured()) {
    throw new Error(
      "R2 is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, " +
        "R2_SECRET_ACCESS_KEY and the bucket names in .env.local.",
    );
  }

  const connectionString =
    process.env.DIRECT_URL?.trim() ?? process.env.DATABASE_URL?.trim();

  if (!dryRun && !connectionString) {
    throw new Error(
      "DIRECT_URL (or DATABASE_URL) must be set to update listing_images.",
    );
  }

  const pool = connectionString ? new Pool({ connectionString }) : null;
  const db = pool ? drizzle(pool) : null;

  let uploadedImages = 0;
  let uploadedDerivatives = 0;
  let updatedRows = 0;
  const failures: string[] = [];

  try {
    for (const [index, source] of selected.entries()) {
      const label = `[${index + 1}/${selected.length}] ${source.imageKey}`;

      try {
        const downloaded = await download(source.url);
        const photo = await processPhoto(downloaded.bytes);
        const compressed = await compressOriginal(downloaded.bytes);
        const storedOriginal =
          compressed.body.byteLength < downloaded.bytes.byteLength
            ? compressed
            : {
                body: downloaded.bytes,
                contentType: downloaded.contentType,
                extension: downloaded.extension,
                hash: mediaContentHash(downloaded.bytes),
              };
        const originalKey = `originals/${ORIGINALS_FOLDER}/${storedOriginal.hash}.${storedOriginal.extension}`;

        if (dryRun) {
          console.log(
            `${label}: ${photo.width}x${photo.height}, ${photo.derivatives.length} derivatives -> ${photo.storageKey}`,
          );
          continue;
        }

        for (const derivative of photo.derivatives) {
          await putPublicObject(
            derivative.key,
            derivative.body,
            derivative.contentType,
          );
          uploadedDerivatives += 1;
        }

        await putOriginalObject(
          originalKey,
          storedOriginal.body,
          storedOriginal.contentType,
        );
        uploadedImages += 1;

        if (!db) {
          throw new Error("database connection is not available");
        }

        const updated = await db
          .update(listingImages)
          .set({
            storageKey: photo.storageKey,
            originalKey,
            externalUrl: null,
            width: photo.width,
            height: photo.height,
            blurDataUrl: photo.blurDataUrl,
          })
          .where(
            or(
              eq(listingImages.externalUrl, source.url),
              eq(listingImages.storageKey, photo.storageKey),
            ),
          )
          .returning({ id: listingImages.id });

        updatedRows += updated.length;

        console.log(
          `${label}: uploaded original + ${photo.derivatives.length} derivatives, updated ${updated.length} row(s)`,
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        failures.push(`${source.imageKey}: ${message}`);
        console.error(`${label}: failed - ${message}`);
      }
    }
  } finally {
    await pool?.end();
  }

  console.log("");

  if (dryRun) {
    console.log(
      `Dry run complete: ${selected.length} image(s) downloaded and processed; nothing uploaded.`,
    );
    return;
  }

  console.log(
    `Imported ${uploadedImages}/${selected.length} image(s), ${uploadedDerivatives} derivative(s); updated ${updatedRows} database row(s).`,
  );

  if (failures.length > 0) {
    console.error(`\n${failures.length} image(s) failed:`);
    for (const failure of failures) {
      console.error(`- ${failure}`);
    }
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
