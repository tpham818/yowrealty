// @vitest-environment node

import { access, mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { deleteBlogCoverObjects } from "./storage";

const HASH = "0123456789abcdef";
const PUBLIC_BASE = path.resolve("public/uploads/blog", HASH);
const ORIGINAL = path.resolve(".data/media/originals/blog", HASH);

async function exists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);

    return true;
  } catch {
    return false;
  }
}

async function writeFixture(): Promise<void> {
  await mkdir(path.dirname(PUBLIC_BASE), { recursive: true });

  for (const width of [400, 800, 1200, 1600]) {
    for (const extension of ["avif", "webp"]) {
      await writeFile(`${PUBLIC_BASE}-${width}.${extension}`, "fixture");
    }
  }

  await mkdir(path.dirname(ORIGINAL), { recursive: true });
  await writeFile(ORIGINAL, "fixture");
}

async function cleanupFixture(): Promise<void> {
  for (const width of [400, 800, 1200, 1600]) {
    for (const extension of ["avif", "webp"]) {
      await rm(`${PUBLIC_BASE}-${width}.${extension}`, { force: true });
    }
  }

  await rm(ORIGINAL, { force: true });
}

afterEach(cleanupFixture);

describe("deleteBlogCoverObjects", () => {
  it("removes every public derivative and the private original", async () => {
    await writeFixture();

    expect(await exists(`${PUBLIC_BASE}-1200.avif`)).toBe(true);
    expect(await exists(ORIGINAL)).toBe(true);

    await deleteBlogCoverObjects(`blog/${HASH}-1200.avif`);

    expect(await exists(`${PUBLIC_BASE}-1200.avif`)).toBe(false);
    expect(await exists(`${PUBLIC_BASE}-1600.webp`)).toBe(false);
    expect(await exists(ORIGINAL)).toBe(false);
  });

  it("ignores local fixture paths and absolute URLs", async () => {
    await writeFixture();

    await deleteBlogCoverObjects("/media/home/da-nang-aerial.webp");
    await deleteBlogCoverObjects("https://example.com/cover.webp");

    expect(await exists(`${PUBLIC_BASE}-1200.avif`)).toBe(true);
    expect(await exists(ORIGINAL)).toBe(true);
  });
});
