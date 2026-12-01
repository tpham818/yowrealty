// @vitest-environment node

import { describe, expect, it } from "vitest";

import {
  ADMIN_MESSAGES,
  DEFAULT_ADMIN_LOCALE,
  formatAdminMessage,
  getAdminMessages,
  isAdminLocale,
} from "./messages";

function keyPaths(value: unknown, prefix = ""): string[] {
  if (!value || typeof value !== "object") {
    return [prefix];
  }

  return Object.entries(value).flatMap(([key, child]) =>
    keyPaths(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe("admin dictionary", () => {
  it("has identical keys in Vietnamese and English", () => {
    expect(keyPaths(ADMIN_MESSAGES.vi).sort()).toEqual(
      keyPaths(ADMIN_MESSAGES.en).sort(),
    );
  });

  it("defaults to Vietnamese", () => {
    expect(DEFAULT_ADMIN_LOCALE).toBe("vi");
    expect(getAdminMessages("vi").common.dashboard).toBe("Bảng điều khiển");
    expect(getAdminMessages("en").common.dashboard).toBe("Dashboard");
  });

  it("recognises only supported locales", () => {
    expect(isAdminLocale("vi")).toBe(true);
    expect(isAdminLocale("en")).toBe(true);
    expect(isAdminLocale("fr")).toBe(false);
    expect(isAdminLocale(undefined)).toBe(false);
  });

  it("interpolates placeholders", () => {
    expect(
      formatAdminMessage("Showing {from}–{to} of {total}", {
        from: 1,
        to: 20,
        total: 42,
      }),
    ).toBe("Showing 1–20 of 42");
  });
});
