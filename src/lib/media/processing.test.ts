// @vitest-environment node

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { compressOriginal, processPhoto } from "./processing";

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
    const processed = await processPhoto(await sourceImage());

    expect(processed.width).toBe(640);
    expect(processed.height).toBe(480);
    expect(processed.blurDataUrl).toMatch(/^data:image\/webp;base64,/);
    expect(processed.storageKey).toMatch(/^listings\/[a-f0-9]{16}-1200\.avif$/);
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

  it("writes blog covers under the separate blog prefix", async () => {
    const processed = await processPhoto(await sourceImage(), {
      prefix: "blog",
    });

    expect(processed.storageKey).toMatch(/^blog\/[a-f0-9]{16}-1200\.avif$/);
    expect(
      processed.derivatives.every((derivative) =>
        derivative.key.startsWith("blog/"),
      ),
    ).toBe(true);
  }, 30_000);

  it("rejects empty or corrupt input", async () => {
    await expect(processPhoto(new Uint8Array())).rejects.toThrow();
    await expect(
      processPhoto(new TextEncoder().encode("not an image")),
    ).rejects.toThrow();
    await expect(compressOriginal(new Uint8Array())).rejects.toThrow();
    await expect(
      compressOriginal(new TextEncoder().encode("not an image")),
    ).rejects.toThrow();
  });

  it("compresses a photo source to a 2400px mozjpeg archive", async () => {
    const source = await sharp({
      create: {
        width: 3000,
        height: 2000,
        channels: 3,
        background: { r: 120, g: 90, b: 60 },
      },
    })
      .jpeg({ quality: 95 })
      .toBuffer();

    const compressed = await compressOriginal(new Uint8Array(source));

    expect(compressed.width).toBe(2400);
    expect(compressed.height).toBe(1600);
    expect(compressed.contentType).toBe("image/jpeg");
    expect(compressed.extension).toBe("jpg");
    expect(compressed.hash).toMatch(/^[a-f0-9]{16}$/);
    expect(compressed.body.byteLength).toBeGreaterThan(0);
  });

  it("keeps transparency by storing an alpha source as WebP", async () => {
    const source = await sharp({
      create: {
        width: 1200,
        height: 800,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0.5 },
      },
    })
      .png()
      .toBuffer();

    const compressed = await compressOriginal(new Uint8Array(source));

    expect(compressed.contentType).toBe("image/webp");
    expect(compressed.extension).toBe("webp");
    expect(compressed.width).toBe(1200);
    expect(compressed.height).toBe(800);
  });

  it("does not enlarge a source smaller than 2400px", async () => {
    const source = await sharp({
      create: {
        width: 1000,
        height: 800,
        channels: 3,
        background: { r: 20, g: 20, b: 20 },
      },
    })
      .jpeg()
      .toBuffer();

    const compressed = await compressOriginal(new Uint8Array(source));

    expect(compressed.width).toBe(1000);
    expect(compressed.height).toBe(800);
  });
});
