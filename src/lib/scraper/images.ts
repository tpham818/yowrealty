import {
  detectImageContentType,
  extensionForContentType,
  getOriginalObject,
  isMediaStorageConfigured,
  putOriginalObject,
  putPublicObject,
  R2_MAX_ORIGINAL_BYTES,
} from "@/lib/media/r2";
import { mediaContentHash, processPhoto } from "@/lib/media/photo-processing";

import { imageDhash } from "./image-hash";
import type { ImageInsert } from "./repository";

/** Download, hash and archive post images (YOW-0026). */

export interface IngestedImage {
  hash: string;
  key: string;
  contentType: string;
}

export interface IngestedImages {
  images: IngestedImage[];
  failures: string[];
}

const MAX_IMAGES = 10;

export async function downloadImage(
  url: string,
): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  try {
    const response = await fetch(url, {
      headers: {
        "user-agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
          "(KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        referer: "https://www.facebook.com/",
        accept: "image/avif,image/webp,image/*,*/*;q=0.8",
      },
      signal: AbortSignal.timeout(30_000),
    });

    if (!response.ok) return null;

    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    if (bytes.byteLength === 0 || bytes.byteLength > R2_MAX_ORIGINAL_BYTES) {
      return null;
    }

    const contentType = detectImageContentType(bytes);
    if (!contentType) return null;

    return { bytes, contentType };
  } catch {
    return null;
  }
}

export async function ingestImages(
  urls: readonly string[],
): Promise<IngestedImages> {
  const failures: string[] = [];

  if (!isMediaStorageConfigured()) {
    return {
      images: [],
      failures: ["R2 is not configured; images were not archived."],
    };
  }

  const images: IngestedImage[] = [];
  const seen = new Set<string>();

  for (const url of urls.slice(0, MAX_IMAGES)) {
    const downloaded = await downloadImage(url);
    if (!downloaded) {
      failures.push(`Could not download ${url}`);
      continue;
    }

    const hash = await imageDhash(downloaded.bytes);
    if (seen.has(hash)) continue;
    seen.add(hash);

    const extension = extensionForContentType(downloaded.contentType);
    if (!extension) {
      failures.push(`Unsupported image type for ${url}`);
      continue;
    }

    const key = `originals/scraper/${mediaContentHash(
      downloaded.bytes,
    )}.${extension}`;

    try {
      await putOriginalObject(key, downloaded.bytes, downloaded.contentType);
    } catch (error) {
      failures.push(`Could not archive ${url}: ${String(error)}`);
      continue;
    }

    images.push({ hash, key, contentType: downloaded.contentType });
  }

  return { images, failures };
}

export async function processImagesForListing(
  images: readonly IngestedImage[],
  titles: { vi: string; en: string },
): Promise<ImageInsert[]> {
  const rows: ImageInsert[] = [];

  for (const [index, image] of images.entries()) {
    try {
      const original = await getOriginalObject(image.key);
      const processed = await processPhoto(original);

      for (const derivative of processed.derivatives) {
        await putPublicObject(
          derivative.key,
          derivative.body,
          derivative.contentType,
        );
      }

      rows.push({
        storageKey: processed.storageKey,
        originalKey: image.key,
        width: processed.width,
        height: processed.height,
        blurDataUrl: processed.blurDataUrl,
        altVi: `${titles.vi} - ảnh ${index + 1}`,
        altEn: `${titles.en} - photo ${index + 1}`,
        sortOrder: index,
        isCover: index === 0,
      });
    } catch (error) {
      console.error("[scraper] image processing failed", image.key, error);
    }
  }

  return rows;
}
