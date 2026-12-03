import "server-only";

import { Resend } from "resend";

import type { Locale } from "@/i18n/routing";

export interface ContactEmailListing {
  title: string;
  url: string;
}

export interface ContactEmailInput {
  name: string;
  email: string;
  phone: string;
  message: string;
  locale: Locale;
  listing: ContactEmailListing | null;
  /** Logged with failures instead of any visitor data. */
  requestId?: string;
}

export type SendContactEmailResult = { ok: true; id: string } | { ok: false };

export interface SendContactEmailDeps {
  client?: Resend;
  env?: NodeJS.ProcessEnv;
}

const GENERAL_ENQUIRY = "General enquiry";
const HTML_ESCAPE: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) => HTML_ESCAPE[character] ?? character,
  );
}

/** Remove CR/LF (header injection) and collapse whitespace. */
export function sanitizeHeaderValue(value: string): string {
  return value
    .replace(/[\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildContactSubject(input: ContactEmailInput): string {
  const name = sanitizeHeaderValue(input.name).slice(0, 80);
  const context = sanitizeHeaderValue(
    input.listing?.title ?? GENERAL_ENQUIRY,
  ).slice(0, 140);

  return `[YOW] ${name} — ${context}`;
}

function buildTextBody(input: ContactEmailInput): string {
  const lines = [
    "New enquiry from the YOW Realty website",
    "",
    `Name: ${input.name}`,
    `Email: ${input.email}`,
    `Phone: ${input.phone || "—"}`,
    `Locale: ${input.locale}`,
  ];

  if (input.listing) {
    lines.push(`Listing: ${input.listing.title}`, `Link: ${input.listing.url}`);
  } else {
    lines.push(`Listing: ${GENERAL_ENQUIRY}`);
  }

  lines.push("", "Message:", input.message);

  return lines.join("\n");
}

function buildHtmlBody(input: ContactEmailInput): string {
  const rows: [string, string][] = [
    ["Name", escapeHtml(input.name)],
    ["Email", escapeHtml(input.email)],
    ["Phone", escapeHtml(input.phone || "—")],
    ["Locale", escapeHtml(input.locale)],
  ];

  if (input.listing) {
    const title = escapeHtml(input.listing.title);
    const url = escapeHtml(input.listing.url);

    rows.push(["Listing", `${title} — <a href="${url}">${url}</a>`]);
  } else {
    rows.push(["Listing", GENERAL_ENQUIRY]);
  }

  const table = rows
    .map(
      ([label, value]) =>
        `<tr><th align="left" style="padding:4px 12px 4px 0;vertical-align:top">${escapeHtml(
          label,
        )}</th><td style="padding:4px 0;vertical-align:top">${value}</td></tr>`,
    )
    .join("");

  return `<!doctype html>
<html lang="${escapeHtml(input.locale)}">
  <body style="margin:0;padding:24px;background:#f8f5ef;color:#10263c;font-family:Arial,sans-serif">
    <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #a59a8b;border-radius:12px;padding:24px">
      <h1 style="margin:0 0 16px;font-size:20px">New enquiry from the YOW Realty website</h1>
      <table style="border-collapse:collapse;font-size:14px">${table}</table>
      <h2 style="margin:24px 0 8px;font-size:16px">Message</h2>
      <p style="margin:0;white-space:pre-wrap;line-height:1.6">${escapeHtml(
        input.message,
      )}</p>
    </div>
  </body>
</html>`;
}

/**
 * Send a contact enquiry through Resend.
 *
 * All user input is escaped before it reaches the HTML body, and header values
 * are stripped of CR/LF. Failures return `{ ok: false }` so the action can
 * translate them; no visitor data is logged.
 */
export async function sendContactEmail(
  input: ContactEmailInput,
  deps: SendContactEmailDeps = {},
): Promise<SendContactEmailResult> {
  const env = deps.env ?? process.env;
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.CONTACT_FROM_EMAIL?.trim();
  const to = env.CONTACT_TO_EMAIL?.split(",")
    .map((address) => address.trim())
    .filter(Boolean);

  if (!apiKey || !from || !to || to.length === 0) {
    return { ok: false };
  }

  const client = deps.client ?? new Resend(apiKey);

  // Resend's free tier is ~3,000 emails/month and 100/day. Watch usage before
  // it silently blocks real enquiries; the form's error copy keeps the phone
  // fallback visible.
  try {
    const { data, error } = await client.emails.send(
      {
        from,
        to,
        replyTo: sanitizeHeaderValue(input.email),
        subject: buildContactSubject(input),
        html: buildHtmlBody(input),
        text: buildTextBody(input),
      },
      {
        // The platform function has its own limit; fail the form before that
        // so the visitor sees the phone/email fallback instead of a timeout.
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (error || !data?.id) {
      console.error("[contact] send failed", {
        requestId: input.requestId ?? "unknown",
        result: "send",
      });

      return { ok: false };
    }

    return { ok: true, id: data.id };
  } catch {
    console.error("[contact] send failed", {
      requestId: input.requestId ?? "unknown",
      result: "send",
    });

    return { ok: false };
  }
}
