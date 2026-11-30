import { afterEach, describe, expect, it } from "vitest";

import {
  readMapCamera,
  readScrollPosition,
  writeMapCamera,
  writeScrollPosition,
} from "./results-state";

afterEach(() => {
  sessionStorage.clear();
});

describe("map camera persistence", () => {
  it("round-trips a camera per key", () => {
    writeMapCamera("map:buy", {
      longitude: 108.2,
      latitude: 16.05,
      zoom: 13.5,
    });

    expect(readMapCamera("map:buy")).toEqual({
      longitude: 108.2,
      latitude: 16.05,
      zoom: 13.5,
    });
    expect(readMapCamera("map:rent")).toBeNull();
  });

  it("ignores malformed camera values", () => {
    sessionStorage.setItem("map:buy", JSON.stringify({ longitude: "x" }));

    expect(readMapCamera("map:buy")).toBeNull();
  });
});

describe("scroll position persistence", () => {
  it("round-trips and normalizes offsets", () => {
    writeScrollPosition("list:buy", 480.4);
    expect(readScrollPosition("list:buy")).toBe(480);

    writeScrollPosition("list:buy", -10);
    expect(readScrollPosition("list:buy")).toBe(0);
  });

  it("returns null for missing or invalid values", () => {
    expect(readScrollPosition("list:missing")).toBeNull();

    sessionStorage.setItem("list:buy", JSON.stringify("not-a-number"));
    expect(readScrollPosition("list:buy")).toBeNull();
  });
});
