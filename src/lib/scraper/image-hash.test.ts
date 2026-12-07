import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { hammingDistance, hashesMatch, imageDhash } from "./image-hash";

async function pattern(seed: number): Promise<Uint8Array> {
  const width = 32;
  const height = 32;
  const channels = 3;
  const buffer = Buffer.alloc(width * height * channels);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * channels;
      buffer[offset] = (x * 7 + seed * 13) % 256;
      buffer[offset + 1] = (y * 11 + seed * 5) % 256;
      buffer[offset + 2] = (x * y + seed) % 256;
    }
  }

  return sharp(buffer, { raw: { width, height, channels } })
    .png()
    .toBuffer();
}

describe("imageDhash", () => {
  it("is stable for identical images", async () => {
    const bytes = await pattern(1);
    expect(await imageDhash(bytes)).toBe(await imageDhash(bytes));
  });

  it("separates different images", async () => {
    const a = await imageDhash(await pattern(1));
    const b = await imageDhash(await pattern(9));
    expect(hammingDistance(a, b)).toBeGreaterThan(6);
    expect(hashesMatch(a, b)).toBe(false);
  });
});
