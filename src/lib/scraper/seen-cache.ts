import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { dirname } from "node:path";

/**
 * Local ledger of every post the scraper has already looked at (YOW-0026).
 *
 * Ignored wanted/spam posts never enter Postgres, but the crawler still needs
 * to remember them so the next run does not re-classify the same post. This
 * file contains only IDs and categories, no post text or images.
 *
 * A JSON file is deliberate: the ledger is a local optimization, not a source
 * of truth. Losing it only causes a re-classification, never a duplicate
 * listing (`listing_posts` has the real unique constraint).
 */
export const DEFAULT_SEEN_CACHE_PATH = ".data/scraper/seen.json";

interface SeenRecord {
  category: string;
  seenAt: string;
}

interface SeenFile {
  version: 1;
  entries: Record<string, SeenRecord>;
}

export interface SeenEntry {
  source: string;
  externalPostId: string;
  category: string;
  seenAt?: string;
}

export class SeenCache {
  private readonly path: string | null;
  private readonly entries = new Map<string, SeenRecord>();
  private dirty = false;

  constructor(path = DEFAULT_SEEN_CACHE_PATH) {
    this.path = path === ":memory:" ? null : path;

    if (!this.path || !existsSync(this.path)) return;

    try {
      const parsed = JSON.parse(readFileSync(this.path, "utf8")) as SeenFile;
      for (const [key, record] of Object.entries(parsed.entries ?? {})) {
        this.entries.set(key, record);
      }
    } catch {
      // A corrupt ledger is disposable; start clean and re-classify.
    }
  }

  private static key(source: string, externalPostId: string): string {
    return `${source}:${externalPostId}`;
  }

  has(source: string, externalPostId: string): boolean {
    return this.entries.has(SeenCache.key(source, externalPostId));
  }

  add(entry: SeenEntry): void {
    const key = SeenCache.key(entry.source, entry.externalPostId);
    if (this.entries.has(key)) return;

    this.entries.set(key, {
      category: entry.category,
      seenAt: entry.seenAt ?? new Date().toISOString(),
    });
    this.dirty = true;
  }

  save(): void {
    if (!this.path || !this.dirty) return;

    mkdirSync(dirname(this.path), { recursive: true });
    const temporary = `${this.path}.tmp`;
    const payload: SeenFile = {
      version: 1,
      entries: Object.fromEntries(this.entries),
    };

    writeFileSync(temporary, `${JSON.stringify(payload)}\n`, "utf8");
    renameSync(temporary, this.path);
    this.dirty = false;
  }

  count(): number {
    return this.entries.size;
  }

  close(): void {
    this.save();
  }
}
