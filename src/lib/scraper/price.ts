import type { ListingKind, PriceParse } from "./types";

/**
 * Vietnamese rental/sale price parser (YOW-0026).
 *
 * Handles the shorthand that actually appears in Da Nang group posts:
 * `15tr`, `15 triệu`, `1ty5`, `3,2 tỷ`, `4ty5x`, `$800`, `13.5M`, `1xx`,
 * `15.000.000`, `15,000,000`. Phone numbers and URLs are masked first so a
 * contact number is never mistaken for a price.
 */

export const DEFAULT_VND_PER_USD = 26_000;

interface Candidate extends PriceParse {
  start: number;
  end: number;
}

function parseNumericToken(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s/g, "");
  if (!cleaned) return null;

  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");

  if (lastComma !== -1 && lastDot !== -1) {
    const decimalSeparator = lastComma > lastDot ? "," : ".";
    const thousandsSeparator = decimalSeparator === "," ? "." : ",";
    const normalized = cleaned
      .split(thousandsSeparator)
      .join("")
      .replace(decimalSeparator, ".");
    const value = Number(normalized);
    return Number.isFinite(value) ? value : null;
  }

  if (lastComma !== -1) {
    const after = cleaned.slice(lastComma + 1);
    if (after.length <= 2) {
      const value = Number(cleaned.replace(",", "."));
      return Number.isFinite(value) ? value : null;
    }
    const value = Number(cleaned.replace(/,/g, ""));
    return Number.isFinite(value) ? value : null;
  }

  if (lastDot !== -1) {
    const after = cleaned.slice(lastDot + 1);
    if (after.length <= 2) {
      const value = Number(cleaned);
      return Number.isFinite(value) ? value : null;
    }
    const value = Number(cleaned.replace(/\./g, ""));
    return Number.isFinite(value) ? value : null;
  }

  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

function mask(source: string, pattern: RegExp): string {
  return source.replace(pattern, (match) => " ".repeat(match.length));
}

function overlaps(candidates: Candidate[], start: number, end: number): boolean {
  return candidates.some(
    (candidate) => start < candidate.end && end > candidate.start,
  );
}

function isPlausible(vnd: number, kind?: ListingKind): boolean {
  if (kind === "rent") {
    return vnd >= 100_000 && vnd <= 1_000_000_000;
  }
  if (kind === "sale") {
    return vnd >= 10_000_000 && vnd <= 1_000_000_000_000;
  }
  return vnd >= 100_000 && vnd <= 1_000_000_000_000;
}

function pickBest(
  candidates: Candidate[],
  kind?: ListingKind,
): Candidate | null {
  if (candidates.length === 0) return null;

  const plausible = candidates.filter((candidate) =>
    isPlausible(candidate.vnd, kind),
  );
  const pool = plausible.length > 0 ? plausible : candidates;

  const sorted = [...pool].sort((a, b) => {
    if (b.confidence !== a.confidence) return b.confidence - a.confidence;
    // Rent: the monthly rent is usually the smaller of rent/deposit.
    // Sale: the total price is usually the larger of price/fees.
    if (kind === "rent") return a.vnd - b.vnd;
    if (kind === "sale") return b.vnd - a.vnd;
    return a.start - b.start;
  });

  return sorted[0] ?? null;
}

export interface ParsePriceOptions {
  kind?: ListingKind;
  usdRate?: number;
}

export function parsePrice(
  text: string,
  options: ParsePriceOptions = {},
): PriceParse | null {
  const usdRate = options.usdRate ?? DEFAULT_VND_PER_USD;
  const candidates: Candidate[] = [];

  const add = (
    start: number,
    end: number,
    amount: number,
    currency: "VND" | "USD",
    raw: string,
    confidence: number,
  ) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    if (overlaps(candidates, start, end)) return;

    const vnd =
      currency === "USD" ? Math.round(amount * usdRate) : Math.round(amount);

    candidates.push({
      amount,
      currency,
      vnd,
      raw,
      confidence,
      start,
      end,
    });
  };

  // Mask URLs and phone numbers before looking for numbers.
  let source = mask(text, /https?:\/\/\S+|www\.\S+/giu);
  source = mask(source, /(?:\+?84|0)(?:[\s.-]?\d){8,9}/g);

  // 1ty5, 1 tỷ 5, 4ty5x
  const shorthand =
    /(?<![\d.,])(\d{1,3})\s*(?:ty|tỷ|tỉ)\s*(\d)(?:\s*x)?(?![\p{L}\d])/giu;
  for (const match of source.matchAll(shorthand)) {
    const whole = parseNumericToken(match[1] ?? "");
    const decimal = parseNumericToken(match[2] ?? "");
    if (whole === null || decimal === null) continue;
    const amount = whole * 1_000_000_000 + decimal * 100_000_000;
    add(
      match.index ?? 0,
      (match.index ?? 0) + match[0].length,
      amount,
      "VND",
      match[0],
      0.95,
    );
  }

  // $800, 800 USD, 800$
  const usd =
    /(?:\$\s*([0-9][0-9.,]*)(?:\s*(k|m|million))?|([0-9][0-9.,]*)\s*(?:usd|us\$|dollars?)(?:\s*(k|m|million))?|([0-9][0-9.,]*)\s*\$)/giu;
  for (const match of source.matchAll(usd)) {
    const rawNumber = match[1] ?? match[3] ?? match[5];
    const suffix = match[2] ?? match[4];
    const amount = parseNumericToken(rawNumber ?? "");
    if (amount === null) continue;
    const multiplier = suffix
      ? /^(k)$/iu.test(suffix)
        ? 1_000
        : /^(m|million)$/iu.test(suffix)
          ? 1_000_000
          : 1
      : 1;
    add(
      match.index ?? 0,
      (match.index ?? 0) + match[0].length,
      amount * multiplier,
      "USD",
      match[0],
      0.95,
    );
  }

  // 15.000.000đ / 15tr VND / 800k
  const dong =
    /([0-9][0-9.,]*)\s*(?:đ|vnd|vnđ|dong)(?![\p{L}\d])/giu;
  for (const match of source.matchAll(dong)) {
    const amount = parseNumericToken(match[1] ?? "");
    if (amount === null) continue;
    add(
      match.index ?? 0,
      (match.index ?? 0) + match[0].length,
      amount,
      "VND",
      match[0],
      0.95,
    );
  }

  // 15tr, 15 triệu, 3,2 tỷ, 13.5M, 50m2 is excluded by the trailing check.
  const vndSuffix =
    /([0-9][0-9.,]*)\s*(triệu|trieu|million|billion|nghìn|ngan|tr|tỷ|ty|tỉ|bil|m|k)(?![\p{L}\d²])/giu;
  for (const match of source.matchAll(vndSuffix)) {
    const amount = parseNumericToken(match[1] ?? "");
    const suffix = (match[2] ?? "").toLowerCase();
    if (amount === null || !suffix) continue;
    const multiplier = /^(tỷ|ty|tỉ|billion|bil)$/iu.test(suffix)
      ? 1_000_000_000
      : /^(tr|triệu|trieu|million|m)$/iu.test(suffix)
        ? 1_000_000
        : 1_000;
    const confidence = /^(tr|triệu|trieu|million)$/iu.test(suffix)
      ? 0.95
      : /^(tỷ|ty|tỉ|billion|bil)$/iu.test(suffix)
        ? 0.95
        : /^(m)$/iu.test(suffix)
          ? 0.7
          : 0.6;
    add(
      match.index ?? 0,
      (match.index ?? 0) + match[0].length,
      amount * multiplier,
      "VND",
      match[0],
      confidence,
    );
  }

  // 15.000.000 or 15,000,000
  const separated = /(?<![\d.,])\d{1,3}(?:[.,]\d{3})+(?![\d.,])/g;
  for (const match of source.matchAll(separated)) {
    const amount = parseNumericToken(match[0]);
    if (amount === null) continue;
    add(
      match.index ?? 0,
      (match.index ?? 0) + match[0].length,
      amount,
      "VND",
      match[0],
      0.9,
    );
  }

  // 1xx = 100–199 million; weak shorthand used in sale posts.
  const xx = /(?<![\d.,])([1-9])xx(?![\p{L}\d])/giu;
  for (const match of source.matchAll(xx)) {
    const amount = parseNumericToken(match[1] ?? "");
    if (amount === null) continue;
    add(
      match.index ?? 0,
      (match.index ?? 0) + match[0].length,
      amount * 100_000_000,
      "VND",
      match[0],
      0.35,
    );
  }

  // Plain 7–11 digit VND amounts. Skip leading zero (phone-like).
  const plain = /(?<![\d.,])([1-9]\d{6,10})(?![\d.,])/g;
  for (const match of source.matchAll(plain)) {
    const amount = parseNumericToken(match[1] ?? "");
    if (amount === null) continue;
    add(
      match.index ?? 0,
      (match.index ?? 0) + match[0].length,
      amount,
      "VND",
      match[0],
      0.45,
    );
  }

  const best = pickBest(candidates, options.kind);
  if (!best) return null;

  return {
    amount: best.amount,
    currency: best.currency,
    vnd: best.vnd,
    raw: best.raw,
    confidence: best.confidence,
  };
}
