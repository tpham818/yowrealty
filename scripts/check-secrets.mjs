#!/usr/bin/env node

import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

/**
 * Post-build secret scan (YOW-0014).
 *
 * Checks the client bundle and server chunks for the literal values of
 * server-only environment variables. Values are never printed; only the
 * variable name and the file that contains it.
 *
 * Usage:
 *   npm run build
 *   npm run secrets:check
 */

const SECRET_KEYS = [
  "DATABASE_URL",
  "DIRECT_URL",
  "TURNSTILE_SECRET_KEY",
  "RESEND_API_KEY",
  "ADMIN_PASSWORD_HASH",
  "ADMIN_SESSION_SECRET",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "CLOUDFLARE_API_TOKEN",
  "CLOUDFLARE_ZONE_ID",
];

const BUILD_DIRS = [".next/static", ".next/server"];
const TEXT_EXTENSIONS = new Set([
  ".js",
  ".mjs",
  ".cjs",
  ".json",
  ".html",
  ".rsc",
  ".txt",
  ".map",
]);

const IGNORED_VALUES = new Set(["", "true", "false", "1", "0"]);

function parseEnvFile(source) {
  const values = {};

  for (const line of source.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);

    if (!match) {
      continue;
    }

    const [, key, rawValue] = match;
    const value = rawValue.replace(/^(['"])(.*)\1$/, "$2").trim();

    values[key] = value;
  }

  return values;
}

async function loadEnv() {
  const values = {};

  for (const file of [".env", ".env.local", ".env.production"]) {
    try {
      Object.assign(values, parseEnvFile(await readFile(file, "utf8")));
    } catch {
      // Missing env files are normal in CI; process.env still applies.
    }
  }

  for (const key of SECRET_KEYS) {
    if (process.env[key]) {
      values[key] = process.env[key];
    }
  }

  return values;
}

async function collectFiles(directory) {
  let entries;

  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    return [];
  }

  const files = [];

  for (const entry of entries) {
    const absolutePath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      files.push(...(await collectFiles(absolutePath)));
      continue;
    }

    if (TEXT_EXTENSIONS.has(path.extname(entry.name))) {
      files.push(absolutePath);
    }
  }

  return files;
}

async function main() {
  const env = await loadEnv();
  const secrets = Object.entries(env)
    .filter(([key, value]) => SECRET_KEYS.includes(key) && value.length >= 8)
    .filter(([, value]) => !IGNORED_VALUES.has(value.toLowerCase()))
    .filter(
      ([, value]) => !/^(?:change|example|your[-_]|placeholder)/i.test(value),
    );

  let files;

  try {
    files = (await Promise.all(BUILD_DIRS.map(collectFiles))).flat();
  } catch {
    files = [];
  }

  if (files.length === 0) {
    console.error("No build output found. Run `npm run build` first.");
    process.exitCode = 1;
    return;
  }

  let failures = 0;

  for (const file of files) {
    const contents = await readFile(file, "utf8").catch(() => "");
    const relative = path.relative(process.cwd(), file);

    if (contents.includes("r2.dev")) {
      console.error(`[r2.dev] ${relative}`);
      failures += 1;
    }

    for (const [key, value] of secrets) {
      if (contents.includes(value)) {
        console.error(`[${key}] ${relative}`);
        failures += 1;
      }
    }
  }

  if (failures > 0) {
    console.error(`Secret scan failed: ${failures} finding(s).`);
    process.exitCode = 1;
    return;
  }

  console.log(
    `Secret scan passed: ${files.length} files, ${secrets.length} server-only values checked.`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
