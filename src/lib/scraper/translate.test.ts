import { describe, expect, it } from "vitest";

import { buildBilingualPost, redactPhones } from "./translate";

const fakeTranslate =
  (output: string) =>
  async (text: string, target: "vi" | "en"): Promise<string> =>
    `${output}:${target}:${text}`;

describe("buildBilingualPost", () => {
  it("uses a supplied bilingual split without a provider", async () => {
    const result = await buildBilingualPost(
      "ignored",
      "mixed",
      { vi: "Cho thuê", en: "For rent" },
      null,
    );

    expect(result).toEqual({
      vi: "Cho thuê",
      en: "For rent",
      provider: "source",
    });
  });

  it("translates Vietnamese to English", async () => {
    const result = await buildBilingualPost(
      "Cho thuê căn hộ",
      "vi",
      null,
      fakeTranslate("translated"),
    );

    expect(result.vi).toBe("Cho thuê căn hộ");
    expect(result.en).toContain("translated");
    expect(result.provider).toBe("gemini");
  });

  it("translates English to Vietnamese", async () => {
    const result = await buildBilingualPost(
      "Apartment for rent",
      "en",
      null,
      fakeTranslate("translated"),
    );

    expect(result.en).toBe("Apartment for rent");
    expect(result.vi).toContain("translated");
  });

  it("treats mixed prose as Vietnamese", async () => {
    const result = await buildBilingualPost(
      "Cho thuê 2BR apartment",
      "mixed",
      null,
      fakeTranslate("translated"),
    );

    expect(result.vi).toContain("Cho thuê");
    expect(result.en).toContain("translated");
  });

  it("returns none when no provider is configured", async () => {
    const result = await buildBilingualPost(
      "Cho thuê căn hộ",
      "vi",
      null,
      null,
    );

    expect(result).toMatchObject({ provider: "none", en: "" });
  });
});

describe("redactPhones", () => {
  it("tokens and restores numbers", () => {
    const { text, restore } = redactPhones("LH 0905 123 456 ngay");
    expect(text).not.toContain("0905");
    expect(restore(text)).toContain("0905 123 456");
  });
});
