import { describe, expect, it } from "vitest";

import { detectLanguage, splitBilingual } from "./language";

describe("detectLanguage", () => {
  it("detects Vietnamese with diacritics", () => {
    expect(
      detectLanguage(
        "Cho thuê căn hộ 2PN tại Nguyễn Văn Linh, 15tr/tháng, liên hệ ngay",
      ),
    ).toBe("vi");
  });

  it("detects unaccented Vietnamese", () => {
    expect(detectLanguage("cho thue can ho 2pn 15tr lien he")).toBe("vi");
  });

  it("detects English", () => {
    expect(
      detectLanguage(
        "2BR apartment for rent in An Thuong, fully furnished, $800/month",
      ),
    ).toBe("en");
  });
});

describe("splitBilingual", () => {
  it("splits labeled sections", () => {
    const result = splitBilingual(
      "VI: Cho thuê căn hộ 2PN, 15tr/tháng\nEN: 2BR apartment for rent, $800/month",
    );
    expect(result?.vi).toContain("Cho thuê");
    expect(result?.en).toContain("apartment");
  });

  it("splits two clearly different paragraphs", () => {
    const result = splitBilingual(
      "Cho thuê căn hộ 2PN tại Sơn Trà, 15tr/tháng\n\n2BR apartment for rent in Son Tra, $800/month",
    );
    expect(result?.vi).toContain("Cho thuê");
    expect(result?.en).toContain("apartment");
  });

  it("returns null for a single-language post", () => {
    expect(splitBilingual("Cho thuê căn hộ 2PN tại Sơn Trà")).toBeNull();
  });
});
