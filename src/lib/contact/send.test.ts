import { afterEach, describe, expect, it, vi } from "vitest";
import type { Resend } from "resend";

import {
  buildContactSubject,
  escapeHtml,
  sanitizeHeaderValue,
  sendContactEmail,
  type ContactEmailInput,
} from "./send";

const env = {
  RESEND_API_KEY: "re_test",
  CONTACT_FROM_EMAIL: "onboarding@resend.dev",
  CONTACT_TO_EMAIL: "agent@example.com",
} as unknown as NodeJS.ProcessEnv;

const input: ContactEmailInput = {
  name: "Nguyen Van An",
  email: "visitor@example.com",
  phone: "0905 123 456",
  message: "I would like more information about <script>alert('x')</script>.",
  locale: "vi",
  listing: {
    title: "Villa Mỹ Khê",
    url: "http://localhost:3000/vi/homes/villa-my-khe",
  },
  requestId: "request-1",
};

function fakeClient(send: ReturnType<typeof vi.fn>) {
  return { emails: { send } } as unknown as Resend;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("contact email", () => {
  it("escapes HTML and strips CR/LF from header values", () => {
    expect(escapeHtml('<a href="x">&\'</a>')).toBe(
      "&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;",
    );
    expect(sanitizeHeaderValue("Bad\r\nBcc: evil@example.com")).toBe(
      "Bad Bcc: evil@example.com",
    );
  });

  it("builds a subject without header injection", () => {
    const subject = buildContactSubject({
      ...input,
      name: "Bad\r\nBcc: evil@example.com",
    });

    expect(subject).not.toContain("\r");
    expect(subject).not.toContain("\n");
    expect(subject).toBe("[YOW] Bad Bcc: evil@example.com — Villa Mỹ Khê");
  });

  it("sends with the expected fields and escaped bodies", async () => {
    const send = vi.fn().mockResolvedValue({
      data: { id: "email-1" },
      error: null,
    });

    const result = await sendContactEmail(input, {
      client: fakeClient(send),
      env,
    });

    expect(result).toEqual({ ok: true, id: "email-1" });
    expect(send).toHaveBeenCalledOnce();

    const payload = send.mock.calls[0]![0];

    expect(payload).toMatchObject({
      from: "onboarding@resend.dev",
      to: ["agent@example.com"],
      replyTo: "visitor@example.com",
      subject: "[YOW] Nguyen Van An — Villa Mỹ Khê",
    });
    expect(payload.html).toContain("Villa Mỹ Khê");
    expect(payload.html).toContain(
      "http://localhost:3000/vi/homes/villa-my-khe",
    );
    expect(payload.html).toContain("&lt;script&gt;");
    expect(payload.html).not.toContain("<script>");
    expect(payload.text).toContain("I would like more information");
    expect(payload.text).toContain("visitor@example.com");
  });

  it("falls back to a general enquiry without a listing", async () => {
    const send = vi.fn().mockResolvedValue({
      data: { id: "email-2" },
      error: null,
    });

    await sendContactEmail(
      { ...input, listing: null },
      { client: fakeClient(send), env },
    );

    const payload = send.mock.calls[0]![0];

    expect(payload.subject).toBe("[YOW] Nguyen Van An — General enquiry");
    expect(payload.text).toContain("Listing: General enquiry");
  });

  it("splits multiple recipient addresses", async () => {
    const send = vi.fn().mockResolvedValue({
      data: { id: "email-3" },
      error: null,
    });

    await sendContactEmail(input, {
      client: fakeClient(send),
      env: { ...env, CONTACT_TO_EMAIL: "one@example.com, two@example.com" },
    });

    expect(send.mock.calls[0]![0].to).toEqual([
      "one@example.com",
      "two@example.com",
    ]);
  });

  it("does not call Resend when configuration is missing", async () => {
    const send = vi.fn();

    await expect(
      sendContactEmail(input, {
        client: fakeClient(send),
        env: {} as unknown as NodeJS.ProcessEnv,
      }),
    ).resolves.toEqual({ ok: false });
    expect(send).not.toHaveBeenCalled();
  });

  it("returns a failure and logs no visitor data when Resend errors", async () => {
    const send = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "quota exceeded", name: "rate_limit_exceeded" },
    });
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await sendContactEmail(input, {
      client: fakeClient(send),
      env,
    });

    expect(result).toEqual({ ok: false });
    expect(error).toHaveBeenCalledWith("[contact] send failed", {
      requestId: "request-1",
      result: "send",
    });
    expect(JSON.stringify(error.mock.calls)).not.toContain(
      "visitor@example.com",
    );
  });
});
