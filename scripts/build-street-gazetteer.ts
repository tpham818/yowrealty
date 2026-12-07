/**
 * Build the local Da Nang street gazetteer (YOW-0026).
 *
 *   npm run geo:streets
 *   npm run geo:streets -- --input .data/geo/overpass.json
 *
 * Fetches named highways inside the Da Nang bounding box from Overpass and
 * writes `.data/geo/da-nang-streets.json`. The scraper reads that file locally;
 * there are no per-post geocoding calls.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

import {
  buildGazetteer,
  type OverpassWay,
} from "../src/lib/scraper/gazetteer";

const OVERPASS_URLS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
const OUTPUT = resolve(".data/geo/da-nang-streets.json");

// Da Nang and the immediately surrounding coast. Hoi An posts are drafted by
// the importer, so including their streets here is harmless.
const BBOX = "15.95,107.95,16.15,108.35";

const QUERY = `
[out:json][timeout:90];
way["highway"]["name"](${BBOX});
out tags geom;
`;

async function requestOverpass(url: string): Promise<OverpassWay[]> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "user-agent": "yowrealty-street-gazetteer/1.0",
    },
    body: new URLSearchParams({ data: QUERY }),
    signal: AbortSignal.timeout(95_000),
  });

  if (!response.ok) {
    throw new Error(
      `Overpass request failed (${response.status}): ${await response.text()}`,
    );
  }

  const payload = (await response.json()) as { elements?: OverpassWay[] };
  return payload.elements ?? [];
}

async function loadFromOverpass(): Promise<OverpassWay[]> {
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    for (const url of OVERPASS_URLS) {
      try {
        return await requestOverpass(url);
      } catch (error) {
        lastError = error;
        console.warn(`Overpass attempt failed at ${url}; trying next.`);
      }
    }

    if (attempt < 2) {
      const delay = 1_000 * 2 ** attempt;
      await new Promise((resolveDelay) => setTimeout(resolveDelay, delay));
    }
  }

  throw new Error(
    `Overpass is unavailable. Retry later, or save an Overpass JSON response ` +
      `and run \`npm run geo:streets -- --input <file>\`. Last error: ${String(
        lastError,
      )}`,
  );
}

async function loadFromFile(path: string): Promise<OverpassWay[]> {
  const payload = JSON.parse(await readFile(path, "utf8")) as {
    elements?: OverpassWay[];
  };
  return payload.elements ?? [];
}

async function main(): Promise<void> {
  const inputIndex = process.argv.indexOf("--input");
  const input = inputIndex === -1 ? null : process.argv[inputIndex + 1];

  if (inputIndex !== -1 && !input) {
    throw new Error("--input requires a path to an Overpass JSON file.");
  }

  const ways = input ? await loadFromFile(input) : await loadFromOverpass();
  const gazetteer = buildGazetteer(ways, {
    source: input ? `Overpass JSON: ${input}` : "OpenStreetMap via Overpass API",
  });

  await mkdir(dirname(OUTPUT), { recursive: true });
  await writeFile(OUTPUT, `${JSON.stringify(gazetteer)}\n`, "utf8");

  const longStreets = gazetteer.streets.filter(
    (street) => street.lengthM > 500,
  ).length;

  console.log(
    `Wrote ${gazetteer.streets.length} streets to ${OUTPUT} ` +
      `(${longStreets} longer than 500 m).`,
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
