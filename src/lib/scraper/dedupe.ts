import { hashesMatch } from "./image-hash";
import { normalizeText } from "./normalize";

/**
 * Image + street-location dedupe (YOW-0026 / YOW-0025).
 *
 * Phone, poster and price are deliberately ignored. A candidate is only
 * auto-linked when at least two images match AND the locations agree. Every
 * weaker combination goes to the admin review queue.
 */
export interface DedupePost {
  listingId: string | null;
  imageHashes: readonly string[];
  normalizedStreet: string | null;
  lat: number | null;
  lng: number | null;
  unitKey: string | null;
  postedAt: Date;
}

export type DedupeDecision = "link" | "review" | "none";

export interface DedupeResult {
  decision: DedupeDecision;
  listingId: string | null;
  score: number;
  reasons: string[];
}

const EARTH_RADIUS_M = 6_371_000;

function distanceM(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;

  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

export function extractUnitKey(text: string): string | null {
  const match = normalizeText(text).match(
    /\b(?:can|phong|p|unit|apartment|can ho)\s*#?\s*([0-9]{2,5}[a-z]?)\b/u,
  );

  return match?.[1] ?? null;
}

function sharedImageCount(
  a: readonly string[],
  b: readonly string[],
): number {
  const used = new Set<number>();
  let count = 0;

  for (const left of a) {
    for (let index = 0; index < b.length; index += 1) {
      if (used.has(index)) continue;
      const right = b[index];
      if (right && hashesMatch(left, right)) {
        used.add(index);
        count += 1;
        break;
      }
    }
  }

  return count;
}

function locationMatches(post: DedupePost, candidate: DedupePost): boolean {
  if (
    post.normalizedStreet &&
    candidate.normalizedStreet &&
    post.normalizedStreet === candidate.normalizedStreet
  ) {
    return true;
  }

  if (
    post.lat !== null &&
    post.lng !== null &&
    candidate.lat !== null &&
    candidate.lng !== null &&
    distanceM(
      { lat: post.lat, lng: post.lng },
      { lat: candidate.lat, lng: candidate.lng },
    ) <= 100
  ) {
    return true;
  }

  return false;
}

export function compareDedupePost(
  post: DedupePost,
  candidate: DedupePost,
): { decision: DedupeDecision; score: number; reasons: string[] } {
  if (!candidate.listingId) {
    return { decision: "none", score: 0, reasons: [] };
  }

  const shared = sharedImageCount(post.imageHashes, candidate.imageHashes);
  const location = locationMatches(post, candidate);
  const reasons: string[] = [];

  if (shared > 0) reasons.push(`images:${shared}`);
  if (location) reasons.push("location");

  if (
    post.unitKey &&
    candidate.unitKey &&
    post.unitKey !== candidate.unitKey
  ) {
    return {
      decision: "review",
      score: 0.4,
      reasons: [...reasons, "unit-conflict"],
    };
  }

  if (shared >= 2 && location) {
    return { decision: "link", score: 1, reasons };
  }

  if (shared >= 2) {
    return { decision: "review", score: 0.6, reasons };
  }

  if (shared === 1 && location) {
    return { decision: "review", score: 0.5, reasons };
  }

  if (shared === 1) {
    return { decision: "review", score: 0.2, reasons };
  }

  if (location) {
    return { decision: "review", score: 0.3, reasons: ["location"] };
  }

  return { decision: "none", score: 0, reasons: [] };
}

export function dedupePost(
  post: DedupePost,
  candidates: readonly DedupePost[],
): DedupeResult {
  let best: DedupeResult = {
    decision: "none",
    listingId: null,
    score: 0,
    reasons: [],
  };

  for (const candidate of candidates) {
    if (!candidate.listingId) continue;

    const result = compareDedupePost(post, candidate);
    const better =
      result.decision === "link"
        ? best.decision !== "link"
        : result.decision === "review" && best.decision === "none";

    if (better || (result.decision === best.decision && result.score > best.score)) {
      best = {
        decision: result.decision,
        listingId: candidate.listingId,
        score: result.score,
        reasons: result.reasons,
      };
    }
  }

  return best;
}
