import type { BilingualSplit, LanguageCode } from "./types";

/**
 * Hosted translation for scraped posts (YOW-0026).
 *
 * Gemini Flash's free tier is the default. The provider is a plain function so
 * the scraper can run with `none` for dry runs or swap in Azure/DeepL later.
 * Phone numbers are replaced with tokens before the request and restored after
 * translation so free-tier logs do not receive contact data.
 */

export type TranslationProvider = "gemini" | "source" | "none";
export type TranslateFn = (
  text: string,
  target: "vi" | "en",
) => Promise<string | null>;

export interface BilingualPost {
  vi: string;
  en: string;
  provider: TranslationProvider;
}

const PHONE_PATTERN = /(?:\+?84|0)(?:[\s.-]?\d){8,9}/g;
const MAX_TRANSLATION_CHARS = 6_000;

export function redactPhones(text: string): {
  text: string;
  restore: (value: string) => string;
} {
  const phones: string[] = [];
  const redacted = text.replace(PHONE_PATTERN, (match) => {
    const token = `__PHONE_${phones.length}__`;
    phones.push(match);
    return token;
  });

  return {
    text: redacted,
    restore: (value) =>
      value.replace(/__PHONE_(\d+)__/g, (match, index: string) => {
        return phones[Number(index)] ?? match;
      }),
  };
}

function hasVietnamese(value: string): boolean {
  return (
    /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/iu.test(
      value,
    ) ||
    /\b(cho thue|can ho|nha|phong|gia|lien he|thang|quan|phuong|dat|mat bang)\b/u.test(
      value.toLowerCase(),
    )
  );
}

export async function buildBilingualPost(
  text: string,
  language: LanguageCode,
  bilingual: BilingualSplit | null,
  translate: TranslateFn | null,
): Promise<BilingualPost> {
  if (bilingual) {
    return { vi: bilingual.vi, en: bilingual.en, provider: "source" };
  }

  const looksVietnamese =
    language === "vi" || language === "mixed" || hasVietnamese(text);

  if (looksVietnamese) {
    if (!translate) return { vi: text, en: "", provider: "none" };
    const english = await translate(text, "en");
    return english
      ? { vi: text, en: english, provider: "gemini" }
      : { vi: text, en: "", provider: "none" };
  }

  if (!translate) return { vi: "", en: text, provider: "none" };
  const vietnamese = await translate(text, "vi");
  return vietnamese
    ? { vi: vietnamese, en: text, provider: "gemini" }
    : { vi: "", en: text, provider: "none" };
}

export function createGeminiTranslator(
  apiKey = process.env.GEMINI_API_KEY?.trim(),
  model = process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash",
): TranslateFn | null {
  if (!apiKey) return null;

  return async (text, target) => {
    const { text: redacted, restore } = redactPhones(
      text.slice(0, MAX_TRANSLATION_CHARS),
    );
    const language = target === "en" ? "English" : "Vietnamese";
    const prompt =
      `Translate this Da Nang real-estate post into ${language}. ` +
      `Preserve numbers, street names, prices, area and formatting. ` +
      `Do not add commentary. Return only the translation.\n\n${redacted}`;

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model,
        )}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 2_048 },
          }),
          signal: AbortSignal.timeout(60_000),
        },
      );

      if (!response.ok) {
        console.error(
          `[scraper] Gemini translation failed (${response.status}): ${await response.text()}`,
        );
        return null;
      }

      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const translated =
        payload.candidates?.[0]?.content?.parts
          ?.map((part) => part.text ?? "")
          .join("")
          .trim() ?? "";

      return translated ? restore(translated) : null;
    } catch (error) {
      console.error("[scraper] Gemini translation request failed", error);
      return null;
    }
  };
}
