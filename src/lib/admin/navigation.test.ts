// @vitest-environment node

import { describe, expect, it } from "vitest";

import { safeAdminPath, safeNextPath } from "./navigation";

describe("admin navigation guards", () => {
  it("keeps same-site admin paths", () => {
    expect(safeNextPath("/admin/listings?status=draft")).toBe(
      "/admin/listings?status=draft",
    );
    expect(safeAdminPath("/admin/listings/123")).toBe("/admin/listings/123");
  });

  it("rejects external and login-loop targets", () => {
    expect(safeNextPath("https://evil.example/admin")).toBe("/admin");
    expect(safeNextPath("//evil.example/admin")).toBe("/admin");
    expect(safeNextPath("/admin/login")).toBe("/admin");
    expect(safeNextPath("/vi/buy")).toBe("/admin");
    expect(safeAdminPath("//evil.example")).toBe("/admin");
  });

  it("defaults empty input to the dashboard", () => {
    expect(safeNextPath(undefined)).toBe("/admin");
    expect(safeAdminPath("")).toBe("/admin");
  });
});
