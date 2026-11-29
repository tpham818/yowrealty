import { afterEach, describe, expect, it, vi } from "vitest";

describe("VND_PER_USD configuration", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("uses NEXT_PUBLIC_VND_PER_USD when set", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_VND_PER_USD", "20000");

    const { formatPrice, VND_PER_USD } = await import("./money");

    expect(VND_PER_USD).toBe(20_000);
    expect(formatPrice(20_000_000, "en")).toBe("$1,000");
  });

  it("falls back to the default when the value is blank", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_VND_PER_USD", "");

    const { VND_PER_USD } = await import("./money");

    expect(VND_PER_USD).toBe(26_000);
  });
});
