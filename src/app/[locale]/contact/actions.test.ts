import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  headers: new Headers({
    host: "localhost:3000",
    "x-forwarded-for": "203.0.113.5",
  }),
  getListingBySlug: vi.fn(),
  sendContactEmail: vi.fn(),
  verifyTurnstile: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: async () => mocks.headers,
}));

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => `validation:${key}`,
}));

vi.mock("@/lib/listings/repository", () => ({
  getListingBySlug: mocks.getListingBySlug,
}));

vi.mock("@/lib/contact/send", () => ({
  sendContactEmail: mocks.sendContactEmail,
}));

vi.mock("@/lib/contact/turnstile", () => ({
  verifyTurnstile: mocks.verifyTurnstile,
}));

import { resetContactRateLimit } from "@/lib/contact/rate-limit";

import { submitContact } from "./actions";

function contactFormData(overrides: Record<string, string> = {}) {
  const values: Record<string, string> = {
    name: "Nguyen Van An",
    email: "visitor@example.com",
    phone: "0905 123 456",
    message: "I would like more information about this home.",
    consent: "on",
    website: "",
    listingSlug: "",
    turnstileToken: "turnstile-token",
    locale: "vi",
    ...overrides,
  };
  const formData = new FormData();

  for (const [key, value] of Object.entries(values)) {
    formData.set(key, value);
  }

  return formData;
}

beforeEach(() => {
  resetContactRateLimit();
  mocks.headers = new Headers({
    host: "localhost:3000",
    "x-forwarded-for": "203.0.113.5",
  });
  mocks.getListingBySlug.mockReset().mockResolvedValue(null);
  mocks.sendContactEmail.mockReset().mockResolvedValue({
    ok: true,
    id: "email-1",
  });
  mocks.verifyTurnstile.mockReset().mockResolvedValue(true);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("submitContact", () => {
  it("sends a valid enquiry and returns success", async () => {
    const result = await submitContact(null, contactFormData());

    expect(result).toEqual({ ok: true });
    expect(mocks.verifyTurnstile).toHaveBeenCalledWith(
      expect.objectContaining({
        token: "turnstile-token",
        remoteIp: "203.0.113.5",
        expectedHostname: "localhost:3000",
        expectedAction: "contact",
      }),
    );
    expect(mocks.sendContactEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Nguyen Van An",
        email: "visitor@example.com",
        phone: "0905 123 456",
        message: "I would like more information about this home.",
        locale: "vi",
        listing: null,
        requestId: expect.any(String),
      }),
    );
  });

  it("uses the Cloudflare client IP when CF-Ray is present", async () => {
    mocks.headers = new Headers({
      "cf-ray": "8a1b2c3d4e5f-SIN",
      "cf-connecting-ip": "198.51.100.20",
      "x-forwarded-for": "203.0.113.5",
    });

    await submitContact(null, contactFormData());

    expect(mocks.verifyTurnstile).toHaveBeenCalledWith(
      expect.objectContaining({ remoteIp: "198.51.100.20" }),
    );
  });

  it("returns captcha when verification fails and does not send", async () => {
    mocks.verifyTurnstile.mockResolvedValue(false);

    await expect(submitContact(null, contactFormData())).resolves.toEqual({
      ok: false,
      code: "captcha",
    });
    expect(mocks.sendContactEmail).not.toHaveBeenCalled();
  });

  it("pretends success for honeypot submissions without verifying or sending", async () => {
    const result = await submitContact(
      null,
      contactFormData({ website: "https://spam.example" }),
    );

    expect(result).toEqual({ ok: true });
    expect(mocks.verifyTurnstile).not.toHaveBeenCalled();
    expect(mocks.sendContactEmail).not.toHaveBeenCalled();
  });

  it("rejects invalid fields before Turnstile or rate limiting", async () => {
    const result = await submitContact(
      null,
      contactFormData({ email: "not-an-email" }),
    );

    expect(result).toEqual({ ok: false, code: "validation" });
    expect(mocks.verifyTurnstile).not.toHaveBeenCalled();
    expect(mocks.sendContactEmail).not.toHaveBeenCalled();
  });

  it("limits the sixth submission from one IP in ten minutes", async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(submitContact(null, contactFormData())).resolves.toEqual({
        ok: true,
      });
    }

    await expect(submitContact(null, contactFormData())).resolves.toEqual({
      ok: false,
      code: "rate",
    });
    expect(mocks.sendContactEmail).toHaveBeenCalledTimes(5);
  });

  it("includes a valid listing title and link in the email", async () => {
    mocks.getListingBySlug.mockResolvedValue({
      slug: "villa-my-khe",
      title: { vi: "Biệt thự Mỹ Khê", en: "My Khe Villa" },
    });

    const result = await submitContact(
      null,
      contactFormData({ listingSlug: "villa-my-khe", locale: "en" }),
    );

    expect(result).toEqual({ ok: true });
    expect(mocks.getListingBySlug).toHaveBeenCalledWith("villa-my-khe");
    expect(mocks.sendContactEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        locale: "en",
        listing: {
          title: "My Khe Villa",
          url: expect.stringContaining("/en/homes/villa-my-khe"),
        },
      }),
    );
  });

  it("ignores an unknown listing slug", async () => {
    const result = await submitContact(
      null,
      contactFormData({ listingSlug: "does-not-exist" }),
    );

    expect(result).toEqual({ ok: true });
    expect(mocks.sendContactEmail).toHaveBeenCalledWith(
      expect.objectContaining({ listing: null }),
    );
  });

  it("falls back to Vietnamese for an unsupported locale field", async () => {
    await submitContact(null, contactFormData({ locale: "fr" }));

    expect(mocks.sendContactEmail).toHaveBeenCalledWith(
      expect.objectContaining({ locale: "vi" }),
    );
  });

  it("returns send when Resend fails", async () => {
    mocks.sendContactEmail.mockResolvedValue({ ok: false });

    await expect(submitContact(null, contactFormData())).resolves.toEqual({
      ok: false,
      code: "send",
    });
  });
});
