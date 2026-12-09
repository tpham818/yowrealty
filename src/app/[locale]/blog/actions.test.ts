import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  headers: new Headers({
    host: "localhost:3000",
    "x-forwarded-for": "203.0.113.5",
  }),
  subscribeBlogSubscriber: vi.fn(),
  verifyTurnstile: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: async () => mocks.headers,
}));

vi.mock("@/lib/blog/subscribers", () => ({
  subscribeBlogSubscriber: mocks.subscribeBlogSubscriber,
}));

vi.mock("@/lib/contact/turnstile", () => ({
  verifyTurnstile: mocks.verifyTurnstile,
}));

import { resetBlogSubscribeRateLimit } from "@/lib/blog/subscribe-rate-limit";

import { subscribeToBlog } from "./actions";

function subscribeFormData(overrides: Record<string, string> = {}) {
  const values: Record<string, string> = {
    email: "visitor@example.com",
    website: "",
    turnstileToken: "turnstile-token",
    locale: "en",
    ...overrides,
  };
  const formData = new FormData();

  for (const [key, value] of Object.entries(values)) {
    formData.set(key, value);
  }

  return formData;
}

beforeEach(() => {
  resetBlogSubscribeRateLimit();
  mocks.headers = new Headers({
    host: "localhost:3000",
    "x-forwarded-for": "203.0.113.5",
  });
  mocks.subscribeBlogSubscriber.mockReset().mockResolvedValue(true);
  mocks.verifyTurnstile.mockReset().mockResolvedValue(true);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("subscribeToBlog", () => {
  it("stores a valid address and verifies the captcha", async () => {
    const result = await subscribeToBlog(null, subscribeFormData());

    expect(result).toEqual({ ok: true, code: "subscribed" });
    expect(mocks.verifyTurnstile).toHaveBeenCalledWith(
      expect.objectContaining({
        token: "turnstile-token",
        remoteIp: "203.0.113.5",
        expectedHostname: "localhost:3000",
        expectedAction: "blog_subscribe",
      }),
    );
    expect(mocks.subscribeBlogSubscriber).toHaveBeenCalledWith(
      "visitor@example.com",
      "en",
    );
  });

  it("normalizes the address before storing it", async () => {
    await subscribeToBlog(
      null,
      subscribeFormData({ email: "  Visitor@Example.COM " }),
    );

    expect(mocks.subscribeBlogSubscriber).toHaveBeenCalledWith(
      "visitor@example.com",
      "en",
    );
  });

  it("reports an already-subscribed address as success", async () => {
    mocks.subscribeBlogSubscriber.mockResolvedValue(false);

    await expect(subscribeToBlog(null, subscribeFormData())).resolves.toEqual({
      ok: true,
      code: "already",
    });
  });

  it("returns invalid for a malformed address before captcha or rate limiting", async () => {
    const result = await subscribeToBlog(
      null,
      subscribeFormData({ email: "not-an-email" }),
    );

    expect(result).toEqual({ ok: false, code: "invalid" });
    expect(mocks.verifyTurnstile).not.toHaveBeenCalled();
    expect(mocks.subscribeBlogSubscriber).not.toHaveBeenCalled();
  });

  it("returns captcha when verification fails and stores nothing", async () => {
    mocks.verifyTurnstile.mockResolvedValue(false);

    await expect(subscribeToBlog(null, subscribeFormData())).resolves.toEqual({
      ok: false,
      code: "captcha",
    });
    expect(mocks.subscribeBlogSubscriber).not.toHaveBeenCalled();
  });

  it("pretends success for honeypot submissions without verifying or storing", async () => {
    const result = await subscribeToBlog(
      null,
      subscribeFormData({ website: "https://spam.example" }),
    );

    expect(result).toEqual({ ok: true, code: "subscribed" });
    expect(mocks.verifyTurnstile).not.toHaveBeenCalled();
    expect(mocks.subscribeBlogSubscriber).not.toHaveBeenCalled();
  });

  it("limits the sixth attempt from one IP in ten minutes", async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(subscribeToBlog(null, subscribeFormData())).resolves.toEqual(
        { ok: true, code: "subscribed" },
      );
    }

    await expect(subscribeToBlog(null, subscribeFormData())).resolves.toEqual({
      ok: false,
      code: "rate",
    });
    expect(mocks.subscribeBlogSubscriber).toHaveBeenCalledTimes(5);
  });

  it("returns error when the database write fails", async () => {
    mocks.subscribeBlogSubscriber.mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(subscribeToBlog(null, subscribeFormData())).resolves.toEqual({
      ok: false,
      code: "error",
    });
  });
});
