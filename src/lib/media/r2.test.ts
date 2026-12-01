// @vitest-environment node

import { afterEach, describe, expect, it } from "vitest";

import {
  R2_MAX_ORIGINAL_BYTES,
  buildOriginalKey,
  detectImageContentType,
  extensionForContentType,
  isMediaStorageConfigured,
  siblingDerivativeKeys,
} from "./r2";

function bytes(...values: number[]): Uint8Array {
  return new Uint8Array(values);
}

afterEach(() => {
  delete process.env.R2_ACCOUNT_ID;
  delete process.env.R2_ACCESS_KEY_ID;
  delete process.env.R2_SECRET_ACCESS_KEY;
});

describe("image magic-byte detection", () => {
  it("accepts JPEG, PNG and WebP", () => {
    expect(detectImageContentType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe(
      "image/jpeg",
    );
    expect(
      detectImageContentType(
        bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
      ),
    ).toBe("image/png");
    expect(
      detectImageContentType(
        bytes(
          0x52,
          0x49,
          0x46,
          0x46,
          0x24,
          0x00,
          0x00,
          0x00,
          0x57,
          0x45,
          0x42,
          0x50,
        ),
      ),
    ).toBe("image/webp");
  });

  it("rejects SVG, GIF and arbitrary bytes", () => {
    const svg = new TextEncoder().encode(
      '<svg xmlns="http://www.w3.org/2000/svg">',
    );
    const gif = new TextEncoder().encode("GIF89a");

    expect(detectImageContentType(svg)).toBeNull();
    expect(detectImageContentType(gif)).toBeNull();
    expect(detectImageContentType(bytes(0, 1, 2, 3, 4))).toBeNull();
    expect(detectImageContentType(new Uint8Array())).toBeNull();
  });
});

describe("upload keys", () => {
  it("maps accepted MIME types and refuses the rest", () => {
    expect(extensionForContentType("image/jpeg")).toBe("image/jpeg");
    expect(extensionForContentType("image/png")).toBe("image/png");
    expect(extensionForContentType("image/webp")).toBe("image/webp");
    expect(extensionForContentType("image/svg+xml")).toBeNull();
    expect(extensionForContentType("application/pdf")).toBeNull();
  });

  it("builds a private, non-guessable original key", () => {
    expect(
      buildOriginalKey(
        "f2b9c7a4-1111-4222-8333-444455556666",
        "abc",
        "image/webp",
      ),
    ).toBe("originals/f2b9c7a4-1111-4222-8333-444455556666/abc.webp");
  });

  it("derives all sibling derivatives for deletion", () => {
    const keys = siblingDerivativeKeys("listings/my-home/abc123-1200.avif");

    expect(keys).toHaveLength(8);
    expect(keys).toContain("listings/my-home/abc123-400.avif");
    expect(keys).toContain("listings/my-home/abc123-1600.webp");
  });

  it("reports whether storage is configured", () => {
    expect(isMediaStorageConfigured()).toBe(false);

    process.env.R2_ACCOUNT_ID = "account";
    process.env.R2_ACCESS_KEY_ID = "key";
    process.env.R2_SECRET_ACCESS_KEY = "secret";

    expect(isMediaStorageConfigured()).toBe(true);
    expect(R2_MAX_ORIGINAL_BYTES).toBe(15 * 1024 * 1024);
  });
});
