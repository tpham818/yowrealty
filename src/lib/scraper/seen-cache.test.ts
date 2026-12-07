import { afterEach, describe, expect, it } from "vitest";

import { SeenCache } from "./seen-cache";

const caches: SeenCache[] = [];

function cache(): SeenCache {
  const value = new SeenCache(":memory:");
  caches.push(value);
  return value;
}

afterEach(() => {
  for (const value of caches.splice(0)) value.close();
});

describe("SeenCache", () => {
  it("remembers and de-duplicates by source + post id", () => {
    const seen = cache();
    expect(seen.has("facebook", "123")).toBe(false);

    seen.add({ source: "facebook", externalPostId: "123", category: "spam" });

    expect(seen.has("facebook", "123")).toBe(true);
    expect(seen.has("facebook", "456")).toBe(false);
    expect(seen.has("zalo", "123")).toBe(false);
    expect(seen.count()).toBe(1);
  });

  it("ignores repeat inserts", () => {
    const seen = cache();
    seen.add({ source: "facebook", externalPostId: "123", category: "wanted" });
    seen.add({ source: "facebook", externalPostId: "123", category: "offer" });
    expect(seen.count()).toBe(1);
  });
});
