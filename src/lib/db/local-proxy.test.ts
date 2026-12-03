import { describe, expect, it } from "vitest";

import { resolveLocalProxyUrl } from "./local-proxy";

describe("resolveLocalProxyUrl", () => {
  it("uses the proxy locally", () => {
    expect(
      resolveLocalProxyUrl({
        NEON_LOCAL_PROXY_URL: "http://db.localtest.me:4444/sql",
      }),
    ).toBe("http://db.localtest.me:4444/sql");
  });

  it("trims a configured proxy value", () => {
    expect(
      resolveLocalProxyUrl({
        NEON_LOCAL_PROXY_URL: "  http://db.localtest.me:4444/sql  ",
      }),
    ).toBe("http://db.localtest.me:4444/sql");
  });

  it.each(["http://db.localtest.me:4444/sql", "http://127.0.0.1:4444/sql"])(
    "ignores %s on Vercel",
    (url) => {
      expect(
        resolveLocalProxyUrl({
          VERCEL: "1",
          NEON_LOCAL_PROXY_URL: url,
        }),
      ).toBeUndefined();

      expect(
        resolveLocalProxyUrl({
          VERCEL_ENV: "production",
          NEON_LOCAL_PROXY_URL: url,
        }),
      ).toBeUndefined();
    },
  );

  it("returns undefined when blank", () => {
    expect(
      resolveLocalProxyUrl({ NEON_LOCAL_PROXY_URL: "  " }),
    ).toBeUndefined();
  });
});
