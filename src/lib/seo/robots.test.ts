import { afterEach, describe, expect, it, vi } from "vitest";

import { buildRobotsText } from "./robots";

describe("buildRobotsText", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("blocks the whole site with a comment before launch", () => {
    vi.stubEnv("NEXT_PUBLIC_ALLOW_INDEXING", "false");
    const text = buildRobotsText();

    expect(text).toContain("# Search indexing is disabled until launch");
    expect(text).toContain("Disallow: /");
    expect(text).toContain("Disallow: /admin");
    expect(text).toContain("Sitemap: ");
  });

  it("allows public pages while keeping admin and API blocked", () => {
    vi.stubEnv("NEXT_PUBLIC_ALLOW_INDEXING", "true");
    const text = buildRobotsText();

    expect(text).not.toContain("Disallow: /\n");
    expect(text).toContain("Allow: /");
    expect(text).toContain("Disallow: /admin");
    expect(text).toContain("Disallow: /api/");
  });
});
