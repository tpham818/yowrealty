import { describe, expect, it } from "vitest";

import {
  ADMIN_CACHE_CONTROL,
  buildContentSecurityPolicy,
  buildHeaderRules,
  buildSecurityHeaders,
  TURNSTILE_ORIGIN,
} from "./headers";

describe("buildContentSecurityPolicy", () => {
  it("locks scripts to self, inline Next scripts and Turnstile", () => {
    const csp = buildContentSecurityPolicy({ isProduction: true });

    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain(
      `script-src 'self' 'unsafe-inline' ${TURNSTILE_ORIGIN}`,
    );
    expect(csp).toContain("frame-src https://challenges.cloudflare.com");
    expect(csp).toContain("worker-src 'self' blob:");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain("*");
  });

  it("allows the configured media and tile origins", () => {
    const csp = buildContentSecurityPolicy({
      mediaBaseUrl: "https://cdn.example.com/",
      pmtilesUrl: "https://tiles.example.com/vietnam.pmtiles",
      isProduction: true,
    });

    expect(csp).toContain("img-src 'self' data: blob: https://cdn.example.com");
    expect(csp).toContain("media-src 'self' https://cdn.example.com");
    expect(csp).toContain(
      "connect-src 'self' https://cdn.example.com https://tiles.example.com https://challenges.cloudflare.com",
    );
    expect(csp).not.toContain("https://images.unsplash.com");
  });

  it("allows Unsplash fixtures only outside production", () => {
    expect(buildContentSecurityPolicy({ isProduction: false })).toContain(
      "https://images.unsplash.com",
    );
    expect(buildContentSecurityPolicy({ isProduction: true })).not.toContain(
      "https://images.unsplash.com",
    );
  });

  it("ignores relative URLs because 'self' already covers them", () => {
    const csp = buildContentSecurityPolicy({
      mediaBaseUrl: "/media",
      pmtilesUrl: "/tiles/da-nang.pmtiles",
      isProduction: true,
    });

    expect(csp).not.toContain("http://localhost");
    expect(csp).toContain(
      "connect-src 'self' https://challenges.cloudflare.com",
    );
  });

  it("adds unsafe-eval only in development", () => {
    expect(buildContentSecurityPolicy({ isProduction: false })).toContain(
      "'unsafe-eval'",
    );
    expect(buildContentSecurityPolicy({ isProduction: true })).not.toContain(
      "'unsafe-eval'",
    );
  });

  it("allows the same-origin HMR socket only in development", () => {
    expect(buildContentSecurityPolicy({ isProduction: false })).toContain(
      "ws: wss:",
    );
    expect(buildContentSecurityPolicy({ isProduction: true })).not.toContain(
      "ws:",
    );
  });

  it("upgrades insecure requests only in production", () => {
    expect(buildContentSecurityPolicy({ isProduction: true })).toContain(
      "upgrade-insecure-requests",
    );
    expect(buildContentSecurityPolicy({ isProduction: false })).not.toContain(
      "upgrade-insecure-requests",
    );
  });
});

describe("buildSecurityHeaders", () => {
  it("includes the baseline headers on every response", () => {
    const headers = Object.fromEntries(
      buildSecurityHeaders({ isProduction: false }).map(({ key, value }) => [
        key,
        value,
      ]),
    );

    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["Permissions-Policy"]).toBe(
      "camera=(), microphone=(), geolocation=(self)",
    );
    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["Content-Security-Policy"]).toBeTypeOf("string");
  });

  it("only sends HSTS in production", () => {
    const development = buildSecurityHeaders({ isProduction: false });
    const production = buildSecurityHeaders({ isProduction: true });

    expect(
      development.some(({ key }) => key === "Strict-Transport-Security"),
    ).toBe(false);
    expect(
      production.find(({ key }) => key === "Strict-Transport-Security")?.value,
    ).toBe("max-age=31536000; includeSubDomains");
  });
});

describe("buildHeaderRules", () => {
  it("never caches or indexes admin responses", () => {
    const rules = buildHeaderRules({ isProduction: true });
    const admin = rules.find((rule) => rule.source === "/admin/:path*");

    expect(admin).toBeDefined();
    expect(
      admin?.headers.find(({ key }) => key === "Cache-Control")?.value,
    ).toBe(ADMIN_CACHE_CONTROL);
    expect(
      admin?.headers.find(({ key }) => key === "X-Robots-Tag")?.value,
    ).toContain("noindex");
    expect(
      admin?.headers.find(({ key }) => key === "Cloudflare-CDN-Cache-Control")
        ?.value,
    ).toBe("no-store");
  });

  it("noindexes preview deployments", () => {
    const rules = buildHeaderRules({ isPreview: true, isProduction: false });
    const noindex = rules.filter(
      (rule) =>
        rule.source === "/:path*" &&
        rule.headers.some(
          ({ key, value }) =>
            key === "X-Robots-Tag" && value.includes("noindex"),
        ),
    );

    expect(noindex).toHaveLength(1);
    expect(noindex[0]?.source).toBe("/:path*");
  });

  it("does not noindex production outside /admin", () => {
    const rules = buildHeaderRules({ isProduction: true, isPreview: false });
    const adminSources = new Set(["/admin/:path*", "/api/admin/:path*"]);

    expect(
      rules
        .filter((rule) => !adminSources.has(rule.source))
        .some((rule) => rule.headers.some(({ key }) => key === "X-Robots-Tag")),
    ).toBe(false);
  });

  it("marks admin media routes no-store and noindex", () => {
    const rules = buildHeaderRules({ isProduction: true, isPreview: false });
    const media = rules.find((rule) => rule.source === "/api/admin/:path*");

    expect(
      media?.headers.some(
        ({ key, value }) =>
          key === "Cache-Control" && value.includes("no-store"),
      ),
    ).toBe(true);
    expect(
      media?.headers.some(
        ({ key, value }) => key === "X-Robots-Tag" && value.includes("noindex"),
      ),
    ).toBe(true);
  });

  it("caches brand and font assets immutably", () => {
    const rules = buildHeaderRules();
    const sources = rules.map((rule) => rule.source);

    expect(sources).toContain("/brand/:path*");
    expect(sources).toContain("/fonts/:path*");
  });
});
