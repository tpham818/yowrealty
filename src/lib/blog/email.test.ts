import { describe, expect, it } from "vitest";

import {
  MAX_SUBSCRIBER_EMAIL_LENGTH,
  isValidSubscriberEmail,
  normalizeSubscriberEmail,
} from "./email";

describe("subscriber email helpers", () => {
  it("trims and lowercases so addresses dedupe consistently", () => {
    expect(normalizeSubscriberEmail("  Sub@Example.COM ")).toBe(
      "sub@example.com",
    );
  });

  it("accepts ordinary addresses", () => {
    expect(isValidSubscriberEmail("visitor@example.com")).toBe(true);
    expect(isValidSubscriberEmail("  Visitor@Example.com ")).toBe(true);
  });

  it("rejects malformed addresses", () => {
    expect(isValidSubscriberEmail("")).toBe(false);
    expect(isValidSubscriberEmail("not-an-email")).toBe(false);
    expect(isValidSubscriberEmail("missing@domain")).toBe(false);
    expect(isValidSubscriberEmail("spaces in@example.com")).toBe(false);
  });

  it("rejects addresses longer than the RFC limit", () => {
    const local = "a".repeat(MAX_SUBSCRIBER_EMAIL_LENGTH);

    expect(isValidSubscriberEmail(`${local}@example.com`)).toBe(false);
  });
});
