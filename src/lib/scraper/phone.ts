import { digitsOnly } from "./normalize";
import type { PhoneParse } from "./types";

/**
 * Vietnamese phone normalizer for scraped posts (YOW-0026).
 *
 * Accepts `+84`, `84`, `0`, and separators (spaces, dots, dashes). Prices are
 * not matched because a number must start with `0`/`84`/`+84` and total 10–11
 * digits.
 */

const PHONE_CANDIDATE = /(?:\+?84|0)(?:[\s.-]?\d){8,9}/g;

function normalizeCandidate(raw: string): PhoneParse | null {
  const digits = digitsOnly(raw);

  let national: string | null = null;

  if (digits.startsWith("84") && digits.length === 11) {
    national = digits.slice(2);
  } else if (digits.startsWith("0") && digits.length === 10) {
    national = digits.slice(1);
  } else if (digits.startsWith("84") && digits.length === 10) {
    national = digits.slice(2);
  } else if (digits.startsWith("0") && digits.length === 9) {
    // Some posts drop the leading zero in a landline-like number.
    national = digits.slice(1);
  }

  if (!national || national.length !== 9) return null;
  if (!/^[2-9]/.test(national)) return null;

  return {
    e164: `+84${national}`,
    local: `0${national}`,
    raw,
  };
}

export function parsePhones(text: string): PhoneParse[] {
  const seen = new Set<string>();
  const results: PhoneParse[] = [];

  for (const match of text.matchAll(PHONE_CANDIDATE)) {
    const parsed = normalizeCandidate(match[0]);
    if (!parsed || seen.has(parsed.e164)) continue;
    seen.add(parsed.e164);
    results.push(parsed);
  }

  return results;
}

export function parsePhone(text: string): PhoneParse | null {
  return parsePhones(text)[0] ?? null;
}
