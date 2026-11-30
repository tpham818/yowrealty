import { describe, expect, it } from "vitest";

import { isNavItemActive } from "./nav";

describe("isNavItemActive", () => {
  it("matches exact routes", () => {
    expect(isNavItemActive("/buy", "/buy")).toBe(true);
    expect(isNavItemActive("/rent", "/buy")).toBe(false);
  });

  it("matches nested routes but not similar prefixes", () => {
    expect(isNavItemActive("/buy/123", "/buy")).toBe(true);
    expect(isNavItemActive("/buyer", "/buy")).toBe(false);
  });

  it("handles trailing slashes and the home route", () => {
    expect(isNavItemActive("/buy/", "/buy")).toBe(true);
    expect(isNavItemActive("/", "/")).toBe(true);
    expect(isNavItemActive("", "/")).toBe(true);
    expect(isNavItemActive("/buy", "/")).toBe(false);
  });
});
