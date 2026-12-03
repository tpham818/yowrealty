import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import imageLoader from "./image-loader";

const MEDIA_BASE = "https://cdn.example.com";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_MEDIA_BASE_URL", MEDIA_BASE);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("imageLoader", () => {
  it("rewrites Unsplash placeholders to a responsive width", () => {
    const result = imageLoader({
      src: "https://images.unsplash.com/photo-123?w=1200&q=80&auto=format",
      width: 800,
      quality: 55,
    });
    const url = new URL(result);

    expect(url.searchParams.get("w")).toBe("800");
    expect(url.searchParams.get("q")).toBe("55");
    expect(url.searchParams.get("auto")).toBe("format");
  });

  it("leaves Unsplash URLs alone in production so the CSP fails closed", () => {
    vi.stubEnv("NODE_ENV", "production");

    const src = "https://images.unsplash.com/photo-123?w=1200&q=80";

    expect(imageLoader({ src, width: 800, quality: 55 })).toBe(src);
  });

  it("rewrites an R2 derivative to a sibling width", () => {
    expect(
      imageLoader({
        src: "https://cdn.example.com/listings/villa/abc-1200.avif",
        width: 400,
      }),
    ).toBe("https://cdn.example.com/listings/villa/abc-400.avif");
  });

  it("preserves the query string when rewriting a derivative", () => {
    const result = imageLoader({
      src: "https://cdn.example.com/listings/villa/abc-1200.webp?v=2",
      width: 800,
    });

    expect(result).toBe(
      "https://cdn.example.com/listings/villa/abc-800.webp?v=2",
    );
  });

  it("matches a request width to the nearest generated derivative", () => {
    expect(
      imageLoader({
        src: "https://cdn.example.com/listings/villa/abc-1200.avif",
        width: 640,
      }),
    ).toBe("https://cdn.example.com/listings/villa/abc-800.avif");
  });

  it("appends a width to a media CDN key without one", () => {
    expect(
      imageLoader({
        src: "https://cdn.example.com/listings/villa/abc.avif",
        width: 1600,
      }),
    ).toBe("https://cdn.example.com/listings/villa/abc-1600.avif");
  });

  it("rewrites local development uploads by width", () => {
    expect(
      imageLoader({ src: "/uploads/listings/home/abc-1200.avif", width: 400 }),
    ).toBe("/uploads/listings/home/abc-400.avif");
    expect(
      imageLoader({ src: "/uploads/listings/home/abc.avif", width: 1600 }),
    ).toBe("/uploads/listings/home/abc-1600.avif");
  });

  it("leaves local assets and other origins alone", () => {
    expect(imageLoader({ src: "/brand/logo.svg", width: 400 })).toBe(
      "/brand/logo.svg",
    );
    expect(
      imageLoader({ src: "/map-assets/sprites/light.png", width: 400 }),
    ).toBe("/map-assets/sprites/light.png");
    expect(
      imageLoader({
        src: "https://example.com/team/photo-1200.avif",
        width: 400,
      }),
    ).toBe("https://example.com/team/photo-1200.avif");
  });

  it("returns data and blob URLs untouched", () => {
    const data = "data:image/svg+xml;base64,abc";

    expect(imageLoader({ src: data, width: 400 })).toBe(data);
    expect(imageLoader({ src: "blob:https://x/y", width: 400 })).toBe(
      "blob:https://x/y",
    );
  });
});
