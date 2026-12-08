import { describe, expect, it } from "vitest";

import en from "./en.json";
import vi from "./vi.json";

const NAMESPACES = [
  "nav",
  "home",
  "filters",
  "listing",
  "contact",
  "blog",
  "faq",
  "legal",
  "footer",
  "validation",
  "seo",
] as const;

type Messages = Record<string, unknown>;

function isObject(value: unknown): value is Messages {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function flattenKeys(messages: Messages, prefix = ""): string[] {
  return Object.entries(messages).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;

    return isObject(value) ? flattenKeys(value, path) : [path];
  });
}

function flattenValues(messages: Messages, prefix = ""): [string, unknown][] {
  return Object.entries(messages).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;

    return isObject(value) ? flattenValues(value, path) : [[path, value]];
  });
}

describe("message catalogs", () => {
  it("declares every namespace from the overview", () => {
    expect(Object.keys(vi).sort()).toEqual([...NAMESPACES].sort());
    expect(Object.keys(en).sort()).toEqual([...NAMESPACES].sort());
  });

  it("has identical keys in vi and en", () => {
    expect(flattenKeys(en).sort()).toEqual(flattenKeys(vi).sort());
  });

  it("uses non-empty string values", () => {
    for (const [path, value] of flattenValues(en)) {
      expect(value, path).toBeTypeOf("string");
      expect((value as string).trim(), path).not.toBe("");
    }

    for (const [path, value] of flattenValues(vi)) {
      expect(value, path).toBeTypeOf("string");
      expect((value as string).trim(), path).not.toBe("");
    }
  });
});
