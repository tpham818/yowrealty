import "server-only";

import { Resend } from "resend";

import type { Locale } from "@/i18n/routing";

/** Send the reporter magic link through Resend (YOW-0025). */

export interface SendReporterMagicLinkInput {
  email: string;
  url: string;
  locale: Locale;
  requestId?: string;
}

export interface SendReporterMagicLinkDeps {
  client?: Resend;
  env?: NodeJS.ProcessEnv;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function sendReporterMagicLink(
  input: SendReporterMagicLinkInput,
  deps: SendReporterMagicLinkDeps = {},
): Promise<boolean> {
  const env = deps.env ?? process.env;
  const apiKey = env.RESEND_API_KEY?.trim();
  const from =
    env.REPORTER_FROM_EMAIL?.trim() || env.CONTACT_FROM_EMAIL?.trim();

  if (!apiKey || !from) return false;

  const client = deps.client ?? new Resend(apiKey);
  const vi = input.locale === "vi";
  const subject = vi
    ? "Xác minh email để báo cáo tin đăng YOW Realty"
    : "Verify your email to report a YOW Realty listing";
  const intro = vi
    ? "Nhấn vào liên kết bên dưới để xác minh email và gửi báo cáo về tin đăng."
    : "Use the link below to verify your email and report a listing.";
  const expiry = vi
    ? "Liên kết hết hạn sau 20 phút. Nếu bạn không yêu cầu, hãy bỏ qua email này."
    : "This link expires in 20 minutes. If you did not request it, ignore this email.";
  const safeUrl = escapeHtml(input.url);

  try {
    const { data, error } = await client.emails.send(
      {
        from,
        to: input.email,
        subject,
        text: `${intro}\n\n${input.url}\n\n${expiry}`,
        html: `<!doctype html><html lang="${input.locale}"><body style="margin:0;padding:24px;background:#f8f5ef;color:#10263c;font-family:Arial,sans-serif"><div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #a59a8b;border-radius:12px;padding:24px"><h1 style="margin:0 0 12px;font-size:20px">YOW Realty</h1><p style="line-height:1.6">${escapeHtml(intro)}</p><p><a href="${safeUrl}" style="display:inline-block;background:#10263c;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">${vi ? "Xác minh email" : "Verify email"}</a></p><p style="font-size:13px;color:#5b6570;line-height:1.6">${escapeHtml(expiry)}</p></div></body></html>`,
      },
      { signal: AbortSignal.timeout(10_000) },
    );

    if (error || !data?.id) {
      console.error("[reports] magic link send failed", {
        requestId: input.requestId ?? "unknown",
      });
      return false;
    }

    return true;
  } catch {
    console.error("[reports] magic link send failed", {
      requestId: input.requestId ?? "unknown",
    });
    return false;
  }
}
