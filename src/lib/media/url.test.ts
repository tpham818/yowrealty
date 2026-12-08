import { describe, expect, it } from "vitest";

import { resolveImageSource } from "./url";

describe("resolveImageSource", () => {
  it("passes local paths and absolute URLs through", () => {
    expect(resolveImageSource("/media/home/da-nang-aerial.webp")).toBe(
      "/media/home/da-nang-aerial.webp",
    );
    expect(resolveImageSource("https://example.com/cover.jpg")).toBe(
      "https://example.com/cover.jpg",
    );
  });

  it("resolves storage keys through the media base or local fallback", () => {
    expect(resolveImageSource("blog/abc123-1200.avif")).toContain(
      "blog/abc123-1200.avif",
    );
  });

  it("returns an empty string for an empty value", () => {
    expect(resolveImageSource("")).toBe("");
    expect(resolveImageSource("   ")).toBe("");
  });
});
