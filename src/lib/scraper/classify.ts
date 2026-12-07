import { parseAreaM2, parseBaths, parseBeds } from "./facts";
import { clamp, normalizeText } from "./normalize";
import { parsePhone } from "./phone";
import { parsePrice } from "./price";
import type { Classification, ListingKind, PostClass } from "./types";

/**
 * Deterministic offer / wanted / spam classifier (YOW-0026).
 *
 * This runs before images, extraction or dedupe. Only `offer` posts enter the
 * system; wanted/spam/unknown are ignored. The model is not used here unless a
 * post is genuinely ambiguous (future optional second pass).
 */

const WANTED_PHRASES = [
  "can thue",
  "tim thue",
  "can thue nha",
  "can thue can ho",
  "can thue phong",
  "can mua",
  "khach can",
  "ai co",
  "tim nha thue",
  "looking for",
  "need to rent",
  "wanted",
];

const OFFER_PHRASES = [
  "cho thue",
  "can cho thue",
  "nha cho thue",
  "can ho cho thue",
  "phong cho thue",
  "mat bang cho thue",
  "cho thue nha",
  "cho thue can ho",
  "tim khach",
  "can tim khach",
  "sang nhuong",
  "chuyen nhuong",
  "ban nha",
  "ban can ho",
  "ban dat",
  "for rent",
  "for sale",
  "available for rent",
];

const SPAM_PHRASES = [
  "dich vu",
  "ve sinh",
  "chuyen nha",
  "tuyen dung",
  "viec lam",
  "ban hang",
  "quang cao",
  "khuyen mai",
  "sua chua",
  "noi that",
  "thi cong",
  "dang ky",
  "vay von",
  "ho tro vay",
  "chup anh",
  "marketing",
];

const PROPERTY_WORDS = [
  "can ho",
  "chung cu",
  "nha nguyen can",
  "nha pho",
  "biet thu",
  "phong tro",
  "studio",
  "mat bang",
  "shophouse",
  "dat",
  "nha",
];

const STRONG_WANTED = new Set([
  "can thue",
  "tim thue",
  "can mua",
  "khach can",
  "ai co",
  "need to rent",
  "wanted",
]);

const STRONG_OFFER = new Set([
  "cho thue",
  "tim khach",
  "can tim khach",
  "sang nhuong",
  "chuyen nhuong",
  "ban nha",
  "ban can ho",
  "ban dat",
  "for rent",
  "for sale",
]);

const STRONG_SPAM = new Set([
  "dich vu",
  "ve sinh",
  "tuyen dung",
  "viec lam",
  "ban hang",
  "quang cao",
  "sua chua",
  "noi that",
  "thi cong",
]);

const RENT_WORDS = [
  "cho thue",
  "can thue",
  "for rent",
  "month",
  "thang",
  "/thang",
];

const SALE_WORDS = [
  "ban nha",
  "ban can ho",
  "ban dat",
  "for sale",
  "so do",
  "so hong",
  "sang nhuong",
  "chuyen nhuong",
];

export interface ClassifyOptions {
  imageCount?: number;
  defaultKind?: ListingKind;
}

function hasPhrase(padded: string, phrase: string): boolean {
  return padded.includes(` ${phrase} `);
}

export function classifyPost(
  text: string,
  options: ClassifyOptions = {},
): Classification {
  const padded = ` ${normalizeText(text)} `;
  const reasons: string[] = [];

  let wantedScore = 0;
  let offerScore = 0;
  let spamScore = 0;

  for (const phrase of WANTED_PHRASES) {
    if (hasPhrase(padded, phrase)) {
      wantedScore += 12;
      reasons.push(`wanted:${phrase}`);
    }
  }

  for (const phrase of OFFER_PHRASES) {
    if (hasPhrase(padded, phrase)) {
      offerScore += 6;
      reasons.push(`offer:${phrase}`);
    }
  }

  for (const phrase of SPAM_PHRASES) {
    if (hasPhrase(padded, phrase)) {
      spamScore += 12;
      reasons.push(`spam:${phrase}`);
    }
  }

  for (const word of PROPERTY_WORDS) {
    if (hasPhrase(padded, word)) {
      offerScore += 2;
      reasons.push(`property:${word}`);
    }
  }

  const price = parsePrice(text, { kind: options.defaultKind });
  if (price && price.confidence >= 0.6) {
    offerScore += 3;
    reasons.push(`price:${price.raw}`);
  }

  if (parsePhone(text)) {
    offerScore += 2;
    reasons.push("phone");
  }

  if (parseAreaM2(text) !== null) {
    offerScore += 2;
    reasons.push("area");
  }

  if (parseBeds(text) !== null) {
    offerScore += 2;
    reasons.push("beds");
  }

  if (parseBaths(text) !== null) {
    offerScore += 1;
    reasons.push("baths");
  }

  if ((options.imageCount ?? 0) > 0) {
    offerScore += 1;
    reasons.push("images");
  }

  if (hasPhrase(padded, "ngan sach") || hasPhrase(padded, "budget")) {
    wantedScore += 2;
    reasons.push("budget");
  }

  wantedScore = Math.min(wantedScore, 36);
  offerScore = Math.min(offerScore, 36);
  spamScore = Math.min(spamScore, 36);

  const strongWanted = [...STRONG_WANTED].some((phrase) =>
    hasPhrase(padded, phrase),
  );
  const strongOffer = [...STRONG_OFFER].some((phrase) =>
    hasPhrase(padded, phrase),
  );
  const strongSpam = [...STRONG_SPAM].some((phrase) =>
    hasPhrase(padded, phrase),
  );

  let classification: PostClass = "unknown";

  if (strongSpam && !strongOffer && !strongWanted) {
    classification = "spam";
  } else if (strongWanted && !strongOffer) {
    classification = "wanted";
  } else if (strongOffer && !strongWanted && !strongSpam) {
    classification = "offer";
  } else {
    const maxScore = Math.max(wantedScore, offerScore, spamScore);
    if (wantedScore === maxScore && wantedScore >= 12) {
      classification = "wanted";
    } else if (spamScore === maxScore && spamScore >= 12) {
      classification = "spam";
    } else if (offerScore >= 6) {
      classification = "offer";
    }
  }

  const scores = [wantedScore, offerScore, spamScore].sort((a, b) => b - a);
  const winner = scores[0] ?? 0;
  const runnerUp = scores[1] ?? 0;
  const confidence =
    classification === "unknown"
      ? clamp(0.5 - winner / 40, 0.2, 0.5)
      : clamp(0.55 + (winner - runnerUp) / 40, 0.55, 0.98);

  let listingKind: ListingKind | null = null;
  const saysRent = RENT_WORDS.some((phrase) => hasPhrase(padded, phrase));
  const saysSale = SALE_WORDS.some((phrase) => hasPhrase(padded, phrase));

  if (saysRent && !saysSale) {
    listingKind = "rent";
  } else if (saysSale && !saysRent) {
    listingKind = "sale";
  } else if (options.defaultKind) {
    listingKind = options.defaultKind;
  }

  return {
    class: classification,
    listingKind,
    confidence,
    reasons: reasons.slice(0, 12),
  };
}
