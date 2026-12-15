/**
 * Blog image sourcing and dedup helper.
 *
 * The blog content plan asks for 3–4 licensed images per article. Finding them
 * one article at a time produced repetitive Da Nang skylines, so this tool
 * gives editors and agent runs a shared, licence-aware starting point plus an
 * audit that catches reused photos before import.
 *
 *   npm run blog:images -- search "da nang airport"
 *   npm run blog:images -- search "vietnam pink book" --limit 6
 *   npm run blog:images -- audit
 *   npm run blog:images -- download <image-url> tickets/output/X01-cover.jpg
 *
 * `search` queries Openverse (commercial-use licences) and Wikimedia Commons.
 * Pexels and Unsplash remain good sources; set PEXELS_API_KEY or
 * UNSPLASH_ACCESS_KEY to include them when available.
 *
 * Nothing here writes to the database or R2. Files are saved next to the
 * article JSON and go through `media:import-blog` as usual.
 */
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import sharp from "sharp";

const OUTPUT_DIR = path.join(process.cwd(), "tickets", "output");
const USER_AGENT =
  "YOWRealtyBlogImages/1.0 (+https://yowrealty.com; editorial image sourcing)";

interface ImageSource {
  role: string;
  file: string;
  origin: string;
  sourceUrl?: string;
  license?: string;
  r2Key?: string;
}

interface Article {
  id: string;
  imageSources?: ImageSource[];
}

interface Candidate {
  title: string;
  creator: string;
  license: string;
  licenseUrl?: string;
  pageUrl: string;
  imageUrl: string;
  width?: number;
  height?: number;
  source: string;
}

interface HashEntry {
  article: string;
  role: string;
  file: string;
  hash: bigint;
  sourceUrl?: string;
}

function usage(): never {
  console.error(`Usage:
  blog:images search "<query>" [--limit 8]
  blog:images audit [--max-distance 6]
  blog:images download <url> <out-file> [--width 2400] [--height 1600]

Examples:
  npm run blog:images -- search "da nang airport terminal"
  npm run blog:images -- audit
  npm run blog:images -- download https://... tickets/output/T11-cover.jpg`);
  process.exit(1);
}

function stripHtml(value: string): string {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchJson<T>(
  url: string,
  headers: Record<string, string> = {},
): Promise<T> {
  const response = await fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
      ...headers,
    },
  });

  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}: ${url}`);
  }

  return (await response.json()) as T;
}

async function searchOpenverse(
  query: string,
  limit: number,
): Promise<Candidate[]> {
  const params = new URLSearchParams({
    q: query,
    license_type: "commercial",
    mature: "false",
    page_size: String(limit),
  });

  const data = await fetchJson<{
    results: Array<{
      title?: string;
      creator?: string;
      license?: string;
      license_url?: string;
      foreign_landing_url?: string;
      url?: string;
      width?: number;
      height?: number;
    }>;
  }>(`https://api.openverse.org/v1/images/?${params}`);

  return data.results
    .filter((item) => item.url && item.foreign_landing_url)
    .map((item) => ({
      title: item.title ?? "Untitled",
      creator: item.creator ?? "Unknown",
      license: (item.license ?? "unknown").toUpperCase(),
      licenseUrl: item.license_url,
      pageUrl: item.foreign_landing_url as string,
      imageUrl: item.url as string,
      width: item.width,
      height: item.height,
      source: "Openverse",
    }));
}

async function searchUnsplash(
  query: string,
  limit: number,
): Promise<Candidate[]> {
  const key = process.env.UNSPLASH_ACCESS_KEY?.trim();

  if (!key) return [];

  const params = new URLSearchParams({
    query,
    per_page: String(limit),
    orientation: "landscape",
  });

  const data = await fetchJson<{
    results: Array<{
      description?: string;
      alt_description?: string;
      user?: { name?: string };
      links?: { html?: string };
      urls?: { regular?: string };
      width?: number;
      height?: number;
    }>;
  }>(`https://api.unsplash.com/search/photos?${params}`, {
    Authorization: `Client-ID ${key}`,
    "Accept-Version": "v1",
    "User-Agent": USER_AGENT,
  });

  return data.results
    .filter((item) => item.urls?.regular && item.links?.html)
    .map((item) => ({
      title: item.description ?? item.alt_description ?? "Untitled",
      creator: item.user?.name ?? "Unknown",
      license: "Unsplash License",
      licenseUrl: "https://unsplash.com/license",
      pageUrl: item.links?.html as string,
      imageUrl: item.urls?.regular as string,
      width: item.width,
      height: item.height,
      source: "Unsplash",
    }));
}

async function searchPexels(
  query: string,
  limit: number,
): Promise<Candidate[]> {
  const key = process.env.PEXELS_API_KEY?.trim();

  if (!key) return [];

  const params = new URLSearchParams({
    query,
    per_page: String(limit),
    orientation: "landscape",
  });

  const data = await fetchJson<{
    photos: Array<{
      alt?: string;
      photographer?: string;
      url?: string;
      width?: number;
      height?: number;
      src?: { large2x?: string; original?: string };
    }>;
  }>(`https://api.pexels.com/v1/search?${params}`, {
    Authorization: key,
    "User-Agent": USER_AGENT,
  });

  return data.photos
    .filter((item) => item.url && item.src?.large2x)
    .map((item) => ({
      title: item.alt ?? "Untitled",
      creator: item.photographer ?? "Unknown",
      license: "Pexels License",
      licenseUrl: "https://www.pexels.com/license/",
      pageUrl: item.url as string,
      imageUrl: item.src?.large2x as string,
      width: item.width,
      height: item.height,
      source: "Pexels",
    }));
}

async function searchWikimedia(
  query: string,
  limit: number,
): Promise<Candidate[]> {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrsearch: `filetype:bitmap ${query}`,
    gsrnamespace: "6",
    gsrlimit: String(limit),
    prop: "imageinfo",
    iiprop: "url|size|extmetadata",
    iiurlwidth: "2400",
  });

  const data = await fetchJson<{
    query?: {
      pages?: Record<
        string,
        {
          title?: string;
          imageinfo?: Array<{
            thumburl?: string;
            url?: string;
            width?: number;
            height?: number;
            extmetadata?: Record<string, { value?: string }>;
          }>;
        }
      >;
    };
  }>(`https://commons.wikimedia.org/w/api.php?${params}`);

  return Object.values(data.query?.pages ?? {})
    .map((page) => {
      const info = page.imageinfo?.[0];
      const meta = info?.extmetadata ?? {};
      return {
        title: (page.title ?? "Untitled").replace(/^File:/, ""),
        creator: stripHtml(meta.Artist?.value ?? "Unknown"),
        license: stripHtml(meta.LicenseShortName?.value ?? "Check page"),
        licenseUrl: meta.LicenseUrl?.value,
        pageUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(
          page.title ?? "",
        )}`,
        imageUrl: info?.thumburl ?? info?.url ?? "",
        width: info?.width,
        height: info?.height,
        source: "Wikimedia Commons",
      };
    })
    .filter((item) => item.imageUrl);
}

async function search(query: string, limit: number): Promise<void> {
  const groups = await Promise.all([
    searchOpenverse(query, limit).catch((error) => {
      console.error(`Openverse: ${error.message}`);
      return [];
    }),
    searchWikimedia(query, limit).catch((error) => {
      console.error(`Wikimedia: ${error.message}`);
      return [];
    }),
    searchUnsplash(query, limit).catch((error) => {
      console.error(`Unsplash: ${error.message}`);
      return [];
    }),
    searchPexels(query, limit).catch((error) => {
      console.error(`Pexels: ${error.message}`);
      return [];
    }),
  ]);

  let index = 0;
  const seenUrls = new Set<string>();

  for (const group of groups) {
    for (const item of group) {
      if (seenUrls.has(item.imageUrl)) continue;

      seenUrls.add(item.imageUrl);
      index += 1;
      const size =
        item.width && item.height ? `${item.width}x${item.height}` : "size n/a";
      console.log(`\n${index}. [${item.source}] ${item.title}`);
      console.log(`   ${item.creator} · ${item.license} · ${size}`);
      console.log(`   page:  ${item.pageUrl}`);
      console.log(`   image: ${item.imageUrl}`);
      if (item.licenseUrl) console.log(`   terms: ${item.licenseUrl}`);
    }
  }

  if (index === 0) {
    console.log(`No licensed results for "${query}". Try a broader subject.`);
  }
}

function distance(a: bigint, b: bigint): number {
  const one = BigInt(1);
  let value = a ^ b;
  let count = 0;

  while (value) {
    value &= value - one;
    count += 1;
  }

  return count;
}

async function dhash(file: string): Promise<bigint> {
  const raw = await sharp(file)
    .rotate()
    .greyscale()
    .resize(9, 8, { fit: "fill" })
    .raw()
    .toBuffer();

  const one = BigInt(1);
  let hash = BigInt(0);

  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      const left = raw[y * 9 + x] ?? 0;
      const right = raw[y * 9 + x + 1] ?? 0;
      hash = (hash << one) | (left < right ? one : BigInt(0));
    }
  }

  return hash;
}

async function loadArticles(): Promise<Article[]> {
  const files = (await readdir(OUTPUT_DIR)).filter(
    (file) => file.endsWith(".json") && file !== "image-registry.json",
  );

  const articles: Article[] = [];

  for (const file of files) {
    try {
      const parsed = JSON.parse(
        await readFile(path.join(OUTPUT_DIR, file), "utf8"),
      ) as Article;

      if (parsed.id && Array.isArray(parsed.imageSources)) {
        articles.push(parsed);
      }
    } catch {
      // Ignore partial or non-article JSON while agents are still writing.
    }
  }

  return articles;
}

async function audit(maxDistance: number): Promise<void> {
  const articles = await loadArticles();
  const entries: HashEntry[] = [];
  const byUrl = new Map<string, string[]>();

  for (const article of articles) {
    for (const source of article.imageSources ?? []) {
      const file = path.join(OUTPUT_DIR, source.file);

      let hash: bigint | undefined;

      try {
        hash = await dhash(file);
      } catch {
        console.error(`Skip unreadable image: ${source.file}`);
      }

      if (hash !== undefined) {
        entries.push({
          article: article.id,
          role: source.role,
          file: source.file,
          hash,
          sourceUrl: source.sourceUrl,
        });
      }

      if (source.sourceUrl) {
        const key = source.sourceUrl;
        byUrl.set(key, [
          ...(byUrl.get(key) ?? []),
          `${article.id}:${source.role}`,
        ]);
      }
    }
  }

  const urlDuplicates = [...byUrl.entries()].filter(
    ([, uses]) => uses.length > 1,
  );

  console.log(
    `Scanned ${entries.length} images across ${articles.length} articles.`,
  );

  if (urlDuplicates.length > 0) {
    console.log("\nRepeated source URLs:");

    for (const [url, uses] of urlDuplicates) {
      console.log(`- ${uses.join(", ")}\n  ${url}`);
    }
  } else {
    console.log("\nNo repeated source URLs.");
  }

  const seen = new Set<number>();
  const groups: HashEntry[][] = [];

  for (let i = 0; i < entries.length; i += 1) {
    const current = entries[i];

    if (!current || seen.has(i)) continue;

    const group = [current];
    seen.add(i);

    for (let j = i + 1; j < entries.length; j += 1) {
      const candidate = entries[j];

      if (!candidate || seen.has(j)) continue;

      if (distance(current.hash, candidate.hash) <= maxDistance) {
        group.push(candidate);
        seen.add(j);
      }
    }

    if (group.length > 1) groups.push(group);
  }

  if (groups.length > 0) {
    console.log(`\nNear-duplicate images (distance ≤ ${maxDistance}):`);

    for (const group of groups) {
      console.log(
        `- ${group.map((entry) => `${entry.article}:${entry.role} (${entry.file})`).join(", ")}`,
      );
    }
  } else {
    console.log("No near-duplicate images.");
  }

  const registry = {
    generatedAt: new Date().toISOString(),
    images: entries.map((entry) => ({
      article: entry.article,
      role: entry.role,
      file: entry.file,
      hash: entry.hash.toString(16).padStart(16, "0"),
      sourceUrl: entry.sourceUrl,
    })),
  };

  await writeFile(
    path.join(OUTPUT_DIR, "image-registry.json"),
    `${JSON.stringify(registry, null, 2)}\n`,
  );

  console.log("\nWrote tickets/output/image-registry.json");

  if (urlDuplicates.length > 0 || groups.length > 0) {
    process.exitCode = 1;
  }
}

async function download(
  url: string,
  outFile: string,
  width: number,
  height: number,
): Promise<void> {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "image/*" },
  });

  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}: ${url}`);
  }

  const bytes = Buffer.from(await response.arrayBuffer());
  const target = path.resolve(outFile);

  await sharp(bytes)
    .rotate()
    .resize(width, height, { fit: "cover" })
    .jpeg({ quality: 90, mozjpeg: true })
    .toFile(target);

  const meta = await sharp(target).metadata();
  console.log(`Saved ${target} (${meta.width}x${meta.height}) from ${url}`);
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      limit: { type: "string", default: "8" },
      "max-distance": { type: "string", default: "6" },
      width: { type: "string", default: "2400" },
      height: { type: "string", default: "1600" },
    },
  });

  const [command, first, second] = positionals;

  if (command === "search" && first) {
    await search(first, Number(values.limit));
    return;
  }

  if (command === "audit") {
    await audit(Number(values["max-distance"]));
    return;
  }

  if (command === "download" && first && second) {
    await download(first, second, Number(values.width), Number(values.height));
    return;
  }

  usage();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
