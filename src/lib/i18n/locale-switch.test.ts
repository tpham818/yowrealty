import { describe, expect, it } from "vitest";

import { getLocaleSwitchHref, getOtherLocale } from "./locale-switch";

describe("getOtherLocale", () => {
  it("maps vi → en and en → vi", () => {
    expect(getOtherLocale("vi")).toBe("en");
    expect(getOtherLocale("en")).toBe("vi");
  });
});

describe("getLocaleSwitchHref", () => {
  it("preserves path and query string", () => {
    expect(getLocaleSwitchHref("/vi/buy", "?beds=2")).toBe("/en/buy?beds=2");
    expect(getLocaleSwitchHref("/vi/buy", "beds=2")).toBe("/en/buy?beds=2");
    expect(getLocaleSwitchHref("/en/buy", new URLSearchParams("beds=2"))).toBe(
      "/vi/buy?beds=2",
    );
  });

  it("switches the locale root", () => {
    expect(getLocaleSwitchHref("/vi")).toBe("/en");
    expect(getLocaleSwitchHref("/vi/")).toBe("/en");
  });

  it("preserves nested paths and trailing slashes", () => {
    expect(getLocaleSwitchHref("/vi/homes/abc-123/", "?x=1")).toBe(
      "/en/homes/abc-123?x=1",
    );
  });

  it("prefixes paths that have no locale", () => {
    expect(getLocaleSwitchHref("/buy", "?beds=2")).toBe("/en/buy?beds=2");
  });

  it("supports an explicit target locale", () => {
    expect(getLocaleSwitchHref("/vi/buy", "?beds=2", "en")).toBe(
      "/en/buy?beds=2",
    );
    expect(getLocaleSwitchHref("/en/buy", "", "vi")).toBe("/vi/buy");
  });
});
