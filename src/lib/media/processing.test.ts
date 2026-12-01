// @vitest-environment node

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { processPhoto } from "./processing";

async function sourceImage(): Promise<Uint8Array> {
  const buffer = await sharp({
    create: {
      width: 640,
      height: 480,
      channels: 3,
      background: { r: 190, g: 120, b: 80 },
    },
  })
    .jpeg()
    .toBuffer();

  return new Uint8Array(buffer);
}

describe("photo processing", () => {
  it("normalizes, hashes, and encodes every width/format with an LQIP", async () => {
    const processed = await processPhoto(await sourceImage(), "test-home");

    expect(processed.width).toBe(640);
    expect(processed.height).toBe(480);
    expect(processed.blurDataUrl).toMatch(/^data:image\/webp;base64,/);
    expect(processed.storageKey).toMatch(
      /^listings\/test-home\/[a-f0-9]{16}-1200\.avif$/,
    );
    expect(processed.derivatives).toHaveLength(8);
    expect(processed.derivatives.map((derivative) => derivative.key)).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/-400\.avif$/),
        expect.stringMatching(/-1600\.webp$/),
      ]),
    );

    for (const derivative of processed.derivatives) {
      expect(derivative.body.byteLength).toBeGreaterThan(0);
      expect(["image/avif", "image/webp"]).toContain(derivative.contentType);
    }
  }, 30_000);

  it("rejects empty or corrupt input", async () => {
    await expect(processPhoto(new Uint8Array(), "x")).rejects.toThrow();
    await expect(
      processPhoto(new TextEncoder().encode("not an image"), "x"),
    ).rejects.toThrow();
  });
});
