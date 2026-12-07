import { normalizeText } from "./normalize";
import type { BilingualSplit, LanguageCode } from "./types";

/** Language detection and VI/EN section splitting for scraped posts. */

const VI_DIACRITICS =
  /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/giu;

const VI_WORDS = [
  "nha",
  "can ho",
  "chung cu",
  "cho thue",
  "lien he",
  "gia",
  "phong",
  "nguyen can",
  "mat bang",
  "thang",
  "phuong",
  "quan",
  "dien tich",
];

const EN_WORDS = [
  "apartment",
  "house",
  "for rent",
  "bedroom",
  "bathroom",
  "furnished",
  "month",
  "available",
  "contact",
  "price",
  "villa",
  "studio",
  "rent",
];

function countMatches(text: string, words: readonly string[]): number {
  return words.reduce(
    (count, word) => (text.includes(` ${word} `) ? count + 1 : count),
    0,
  );
}

export function detectLanguage(text: string): LanguageCode {
  const normalized = ` ${normalizeText(text)} `;
  const diacritics = text.match(VI_DIACRITICS)?.length ?? 0;
  // Unaccented Vietnamese is common in group posts, so word matches carry
  // weight even when no diacritics are present.
  const viScore =
    (diacritics > 0 ? 4 : 0) + countMatches(normalized, VI_WORDS) * 2;
  const enScore = countMatches(normalized, EN_WORDS) * 2;

  if (viScore >= 4 && enScore < viScore / 2) return "vi";
  if (enScore >= 4 && viScore < enScore / 2) return "en";
  if (viScore >= 4 && enScore >= 4) return "mixed";
  if (viScore >= 4) return "vi";
  if (enScore >= 3) return "en";
  return "unknown";
}

function splitLabeled(text: string): BilingualSplit | null {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  let current: "vi" | "en" | null = null;
  const buckets: { vi: string[]; en: string[] } = { vi: [], en: [] };

  for (const line of lines) {
    const match = line.match(
      /^\s*(vi|vn|tiếng việt|tieng viet|vietnamese|en|english)\s*[:\-]\s*(.*)$/iu,
    );

    if (match?.[1] !== undefined) {
      const label = match[1].toLowerCase();
      current =
        label === "vi" ||
        label === "vn" ||
        label.startsWith("tiếng") ||
        label.startsWith("tieng") ||
        label === "vietnamese"
          ? "vi"
          : "en";
      const rest = match[2]?.trim();
      if (rest) buckets[current].push(rest);
      continue;
    }

    if (current) buckets[current].push(line);
  }

  const vi = buckets.vi.join("\n").trim();
  const en = buckets.en.join("\n").trim();

  return vi && en ? { vi, en } : null;
}

function splitParagraphs(text: string): BilingualSplit | null {
  const blocks = text
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n|\n-{3,}\n|\n={3,}\n/)
    .map((block) => block.trim())
    .filter(Boolean);

  if (blocks.length < 2) return null;

  const vi: string[] = [];
  const en: string[] = [];

  for (const block of blocks) {
    const language = detectLanguage(block);
    if (language === "vi") vi.push(block);
    else if (language === "en") en.push(block);
  }

  if (vi.length === 0 || en.length === 0) return null;

  return {
    vi: vi.join("\n\n").trim(),
    en: en.join("\n\n").trim(),
  };
}

/**
 * Returns the two language halves when the post clearly contains both.
 * Mixed prose without a clear boundary is left to `detectLanguage`, which the
 * extractor treats as Vietnamese and translates.
 */
export function splitBilingual(text: string): BilingualSplit | null {
  return splitLabeled(text) ?? splitParagraphs(text);
}
