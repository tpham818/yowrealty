import { describe, expect, it, vi } from "vitest";

import { verifyTurnstile } from "./turnstile";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("verifyTurnstile", () => {
  it("returns true for a valid token", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        jsonResponse({ success: true, hostname: "example.com" }),
      );

    await expect(
      verifyTurnstile({
        token: "valid-token",
        remoteIp: "203.0.113.1",
        fetcher,
      }),
    ).resolves.toBe(true);

    expect(fetcher).toHaveBeenCalledOnce();

    const [, init] = fetcher.mock.calls[0]!;
    const body = init?.body as URLSearchParams;

    expect(body.get("secret")).toBeTruthy();
    expect(body.get("response")).toBe("valid-token");
    expect(body.get("remoteip")).toBe("203.0.113.1");
  });

  it("does not send an unknown IP", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ success: true }));

    await verifyTurnstile({
      token: "valid-token",
      remoteIp: "unknown",
      fetcher,
    });

    const [, init] = fetcher.mock.calls[0]!;
    const body = init?.body as URLSearchParams;

    expect(body.has("remoteip")).toBe(false);
  });

  it("rejects empty tokens without calling Cloudflare", async () => {
    const fetcher = vi.fn<typeof fetch>();

    await expect(verifyTurnstile({ token: "  ", fetcher })).resolves.toBe(
      false,
    );
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("fails closed when Cloudflare rejects the token", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({
        success: false,
        "error-codes": ["invalid-input-response"],
      }),
    );

    await expect(verifyTurnstile({ token: "bad", fetcher })).resolves.toBe(
      false,
    );
  });

  it("fails closed on network errors and non-2xx responses", async () => {
    const rejected = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new Error("offline"));
    const serverError = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ success: true }, 500));

    await expect(
      verifyTurnstile({ token: "token", fetcher: rejected }),
    ).resolves.toBe(false);
    await expect(
      verifyTurnstile({ token: "token", fetcher: serverError }),
    ).resolves.toBe(false);
  });

  it("checks the widget action when one is expected", async () => {
    const wrongAction = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ success: true, action: "other" }));
    const rightAction = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ success: true, action: "contact" }));

    await expect(
      verifyTurnstile({
        token: "token",
        expectedAction: "contact",
        fetcher: wrongAction,
      }),
    ).resolves.toBe(false);

    await expect(
      verifyTurnstile({
        token: "token",
        expectedAction: "contact",
        fetcher: rightAction,
      }),
    ).resolves.toBe(true);
  });
});
