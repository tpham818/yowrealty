import { DISTRICTS } from "@/lib/data/districts";
import type { DistrictId } from "@/types/listing";

import { normalizeStreetName, normalizeText } from "./normalize";

/**
 * Local OSM street gazetteer (YOW-0026).
 *
 * The build script turns an Overpass `out geom` response into this compact
 * structure. The scraper loads it from `.data/geo/da-nang-streets.json`; no
 * per-post network calls. `lengthM` is the total of all same-named ways, so a
 * long street gets the low-confidence location flag.
 */

export interface OverpassPoint {
  lat: number;
  lon: number;
}

export interface OverpassWay {
  id: number;
  tags?: Record<string, string>;
  geometry?: OverpassPoint[];
}

export interface StreetSegment {
  wayId: number;
  lengthM: number;
  midpointLat: number;
  midpointLng: number;
}

export interface GazetteerStreet {
  name: string;
  normalizedName: string;
  /** Longest segment's midpoint; used as the display pin. */
  lat: number;
  lng: number;
  lengthM: number;
  segments: StreetSegment[];
  nearestDistrictId: DistrictId | null;
}

export interface Gazetteer {
  version: 1;
  generatedAt: string;
  source: string;
  streets: GazetteerStreet[];
}

const EARTH_RADIUS_M = 6_371_000;

export function haversineM(a: OverpassPoint, b: OverpassPoint): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;

  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

function polylineLength(points: OverpassPoint[]): number {
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    total += haversineM(points[index - 1]!, points[index]!);
  }
  return total;
}

function midpointAlong(
  points: OverpassPoint[],
  lengthM: number,
): OverpassPoint {
  if (points.length === 1) return points[0]!;
  const target = lengthM / 2;
  let travelled = 0;

  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1]!;
    const current = points[index]!;
    const segment = haversineM(previous, current);

    if (travelled + segment >= target) {
      const ratio = segment === 0 ? 0 : (target - travelled) / segment;
      return {
        lat: previous.lat + (current.lat - previous.lat) * ratio,
        lon: previous.lon + (current.lon - previous.lon) * ratio,
      };
    }

    travelled += segment;
  }

  return points[points.length - 1]!;
}

export function nearestDistrictId(
  lat: number,
  lng: number,
): DistrictId | null {
  let best: { id: DistrictId; distance: number } | null = null;

  for (const district of DISTRICTS) {
    const distance = haversineM(
      { lat, lon: lng },
      { lat: district.coords.lat, lon: district.coords.lng },
    );

    if (!best || distance < best.distance) {
      best = { id: district.id, distance };
    }
  }

  return best?.id ?? null;
}

export function buildGazetteer(
  ways: readonly OverpassWay[],
  options: { generatedAt?: string; source?: string } = {},
): Gazetteer {
  const byName = new Map<
    string,
    { name: string; normalizedName: string; segments: StreetSegment[] }
  >();

  for (const way of ways) {
    const name = way.tags?.name?.trim();
    const geometry = way.geometry;
    if (!name || !geometry || geometry.length < 2) continue;

    const lengthM = polylineLength(geometry);
    if (lengthM < 1) continue;

    const normalizedName = normalizeStreetName(name);
    if (!normalizedName) continue;

    const midpoint = midpointAlong(geometry, lengthM);
    const entry = byName.get(normalizedName) ?? {
      name,
      normalizedName,
      segments: [],
    };

    entry.segments.push({
      wayId: way.id,
      lengthM,
      midpointLat: midpoint.lat,
      midpointLng: midpoint.lon,
    });
    byName.set(normalizedName, entry);
  }

  const streets: GazetteerStreet[] = [...byName.values()]
    .map((entry) => {
      const segments = [...entry.segments].sort(
        (a, b) => b.lengthM - a.lengthM,
      );
      const primary = segments[0]!;
      const lengthM = segments.reduce(
        (total, segment) => total + segment.lengthM,
        0,
      );

      return {
        name: entry.name,
        normalizedName: entry.normalizedName,
        lat: primary.midpointLat,
        lng: primary.midpointLng,
        lengthM,
        segments,
        nearestDistrictId: nearestDistrictId(
          primary.midpointLat,
          primary.midpointLng,
        ),
      };
    })
    .sort((a, b) => a.normalizedName.localeCompare(b.normalizedName));

  return {
    version: 1,
    generatedAt: options.generatedAt ?? new Date().toISOString(),
    source: options.source ?? "OpenStreetMap via Overpass API",
    streets,
  };
}

export function findStreetCandidates(
  text: string,
  gazetteer: Gazetteer,
): GazetteerStreet[] {
  const haystack = ` ${normalizeText(text)} `;
  const matches: GazetteerStreet[] = [];

  for (const street of gazetteer.streets) {
    if (haystack.includes(` ${street.normalizedName} `)) {
      matches.push(street);
    }
  }

  return matches.sort(
    (a, b) => b.normalizedName.length - a.normalizedName.length,
  );
}

export interface StreetGeocode {
  street: string;
  normalizedStreet: string;
  lat: number;
  lng: number;
  lengthM: number;
  confidence: "high" | "low";
  districtMatch: boolean;
  candidates: string[];
}

export function geocodeStreet(
  text: string,
  gazetteer: Gazetteer,
  options: { districtId?: DistrictId | null } = {},
): StreetGeocode | null {
  const candidates = findStreetCandidates(text, gazetteer);
  if (candidates.length === 0) return null;

  const districtMatches = options.districtId
    ? candidates.filter(
        (candidate) => candidate.nearestDistrictId === options.districtId,
      )
    : [];

  const pool = districtMatches.length > 0 ? districtMatches : candidates;
  const chosen = pool[0]!;
  const ambiguous = pool.length > 1;
  const districtMatch =
    !options.districtId ||
    chosen.nearestDistrictId === null ||
    chosen.nearestDistrictId === options.districtId;

  return {
    street: chosen.name,
    normalizedStreet: chosen.normalizedName,
    lat: chosen.lat,
    lng: chosen.lng,
    lengthM: chosen.lengthM,
    confidence: ambiguous || !districtMatch ? "low" : "high",
    districtMatch,
    candidates: pool.map((candidate) => candidate.name),
  };
}
