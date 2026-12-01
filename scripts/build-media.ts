import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

import {
  buildSrcSet,
  derivativeKey,
  IMAGE_FORMATS,
  IMAGE_QUALITY,
  IMAGE_WIDTHS,
  type ImageWidth,
} from "../src/lib/media/derivatives";
import type {
  MediaManifest,
  MediaManifestEntry,
} from "../src/lib/media/manifest";

/**
 * Offline image derivative builder (YOW-0014).
 *
 * Usage:
 *   MEDIA_ORIGINALS_DIR=media/originals npm run media:build
 *
 * Originals are private and never committed. The script writes:
 *   media/derived/<base>-<width>.{avif,webp}   → upload to the `yow-public` R2 bucket
 *   src/lib/media/manifest.json                → srcsets + LQIPs for the upload job
 *
 * Upload each file with immutable cache metadata, e.g.:
 *   wrangler r2 object put yow-public/<key> --file <file> \
 *     --cache-control "public, max-age=31536000, immutable"
 *
 * EXIF/GPS is stripped by default (sharp does not copy metadata) and
 * orientation is normalized before resizing.
 */

const ORIGINALS_DIR = path.resolve(
  process.env.MEDIA_ORIGINALS_DIR ?? "media/originals",
);
const DERIVED_DIR = path.resolve(
  process.env.MEDIA_DERIVED_DIR ?? "media/derived",
);
const MANIFEST_PATH = path.resolve("src/lib/media/manifest.json");

const IMAGE_EXTENSIONS = /\.(?:jpe?g|png|webp|avif|tiff?)$/i;
const MIN_SOURCE_WIDTH = 1200;

interface SourceImage {
  absolutePath: string;
  baseKey: string;
}

async function collectImages(directory: string): Promise<SourceImage[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const images: SourceImage[] = [];

  for (const entry of entries) {
    const absolutePath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      images.push(...(await collectImages(absolutePath)));
      continue;
    }

    if (!entry.isFile() || !IMAGE_EXTENSIONS.test(entry.name)) {
      continue;
    }

    const relativeKey = path
      .relative(ORIGINALS_DIR, absolutePath)
      .split(path.sep)
      .join("/")
      .replace(IMAGE_EXTENSIONS, "");
    // Content-hashed keys make every derivative URL immutable: changing the
    // photo produces a new key instead of overwriting a cached object.
    const digest = createHash("sha256")
      .update(await readFile(absolutePath))
      .digest("hex")
      .slice(0, 8);

    images.push({
      absolutePath,
      baseKey: `${relativeKey}.${digest}`,
    });
  }

  return images;
}

async function buildImage(source: SourceImage): Promise<MediaManifestEntry> {
  const image = sharp(source.absolutePath, { failOn: "none" }).rotate();
  const metadata = await image.metadata();

  if (!metadata.width || !metadata.height) {
    throw new Error(`Could not read dimensions for ${source.absolutePath}.`);
  }

  const sourceWidth = metadata.width;

  if (sourceWidth < MIN_SOURCE_WIDTH) {
    throw new Error(
      `${source.absolutePath} is ${sourceWidth}px wide; supply at least ${MIN_SOURCE_WIDTH}px.`,
    );
  }

  const widths = IMAGE_WIDTHS.filter(
    (width): width is ImageWidth => width <= sourceWidth,
  );
  const lqip = await sharp(source.absolutePath)
    .rotate()
    .resize({ width: 24, withoutEnlargement: true })
    .blur(1)
    .webp({ quality: 35 })
    .toBuffer();

  for (const width of widths) {
    for (const format of IMAGE_FORMATS) {
      const key = derivativeKey(source.baseKey, width, format);
      const outputPath = path.join(DERIVED_DIR, key);

      await mkdir(path.dirname(outputPath), { recursive: true });

      const pipeline = sharp(source.absolutePath)
        .rotate()
        .resize({ width, withoutEnlargement: true });

      if (format === "avif") {
        await pipeline.avif({ quality: IMAGE_QUALITY.avif }).toFile(outputPath);
      } else {
        await pipeline.webp({ quality: IMAGE_QUALITY.webp }).toFile(outputPath);
      }
    }
  }

  return {
    width: metadata.width,
    height: metadata.height,
    blurDataUrl: `data:image/webp;base64,${lqip.toString("base64")}`,
    srcSet: {
      avif: buildSrcSet(source.baseKey, "avif", widths),
      webp: buildSrcSet(source.baseKey, "webp", widths),
    },
  };
}

async function readExistingManifest(): Promise<MediaManifest> {
  try {
    const raw = await readFile(MANIFEST_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<MediaManifest>;

    if (parsed.version === 1 && parsed.images) {
      return { version: 1, images: parsed.images };
    }
  } catch {
    // Missing or invalid manifest: start from an empty one.
  }

  return { version: 1, images: {} };
}

async function main() {
  await stat(ORIGINALS_DIR).catch(() => {
    throw new Error(
      `Originals directory not found: ${ORIGINALS_DIR}. Set MEDIA_ORIGINALS_DIR.`,
    );
  });

  const sources = await collectImages(ORIGINALS_DIR);
  const existing = await readExistingManifest();
  const images: MediaManifest["images"] = {};

  for (const source of sources) {
    images[source.baseKey] = await buildImage(source);
    console.log(`built ${source.baseKey} (${IMAGE_FORMATS.join("/")})`);
  }

  // Keep entries for images that already live in R2 but are not in this local
  // originals directory, so a partial rebuild never drops their manifest.
  for (const [key, entry] of Object.entries(existing.images)) {
    images[key] ??= entry;
  }

  const manifest: MediaManifest = {
    version: 1,
    images: Object.fromEntries(
      Object.entries(images).sort(([left], [right]) =>
        left.localeCompare(right),
      ),
    ),
  };

  await writeFile(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);

  console.log(
    `wrote ${Object.keys(manifest.images).length} entries to ${path.relative(
      process.cwd(),
      MANIFEST_PATH,
    )}`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
