import { describe, expect, it } from "vitest";

import {
  baseMediaKey,
  buildRemotePatterns,
  buildSrcSet,
  derivativeKey,
  IMAGE_WIDTHS,
  nearestImageWidth,
} from "./derivatives";

describe("baseMediaKey", () => {
  it("strips a width suffix but keeps the extension", () => {
    expect(baseMediaKey("listings/villa/abc-1200.avif")).toBe(
      "listings/villa/abc.avif",
    );
    expect(baseMediaKey("/listings/villa/abc-400.webp")).toBe(
      "listings/villa/abc.webp",
    );
  });

  it("leaves keys without a width untouched", () => {
    expect(baseMediaKey("listings/villa/abc.avif")).toBe(
      "listings/villa/abc.avif",
    );
  });
});

describe("derivativeKey", () => {
  it("builds the same suffix convention the loader expects", () => {
    expect(derivativeKey("listings/villa/abc-1200.avif", 400, "avif")).toBe(
      "listings/villa/abc-400.avif",
    );
    expect(derivativeKey("listings/villa/abc", 1600, "webp")).toBe(
      "listings/villa/abc-1600.webp",
    );
  });

  it("replaces one format with another", () => {
    expect(derivativeKey("listings/villa/abc-1200.avif", 800, "webp")).toBe(
      "listings/villa/abc-800.webp",
    );
  });
});

describe("buildSrcSet", () => {
  it("lists every configured width with a descriptor", () => {
    const srcSet = buildSrcSet("listings/villa/abc-1200.avif", "avif");

    for (const width of IMAGE_WIDTHS) {
      expect(srcSet).toContain(`listings/villa/abc-${width}.avif ${width}w`);
    }
  });
});

describe("nearestImageWidth", () => {
  it("snaps arbitrary widths to a generated derivative", () => {
    expect(nearestImageWidth(96)).toBe(400);
    expect(nearestImageWidth(640)).toBe(800);
    expect(nearestImageWidth(5000)).toBe(1600);
  });
});

describe("buildRemotePatterns", () => {
  it("allows only the configured media host", () => {
    expect(buildRemotePatterns("https://cdn.example.com/images")).toEqual([
      { protocol: "https", hostname: "cdn.example.com" },
    ]);
  });

  it("keeps the Unsplash fallback while no CDN is configured", () => {
    expect(buildRemotePatterns(undefined)).toEqual([
      { protocol: "https", hostname: "images.unsplash.com" },
    ]);
  });

  it("ignores relative media URLs", () => {
    expect(buildRemotePatterns("/media")).toEqual([
      { protocol: "https", hostname: "images.unsplash.com" },
    ]);
  });
});
