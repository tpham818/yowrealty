"use server";

import { headers } from "next/headers";

import { routing, type Locale } from "@/i18n/routing";
import {
  isValidSubscriberEmail,
  normalizeSubscriberEmail,
} from "@/lib/blog/email";
import { consumeBlogSubscribeRateLimit } from "@/lib/blog/subscribe-rate-limit";
import type {
  SubscribeActionResult,
  SubscribeActionState,
} from "@/lib/blog/subscribe-types";
import { subscribeBlogSubscriber } from "@/lib/blog/subscribers";
import { TURNSTILE_BLOG_SUBSCRIBE_ACTION } from "@/lib/contact/config";
import { getClientIp } from "@/lib/contact/ip";
import { verifyTurnstile } from "@/lib/contact/turnstile";

function resolveActionLocale(value: FormDataEntryValue | null): Locale {
  const requested = String(value ?? "");

  return routing.locales.includes(requested as Locale)
    ? (requested as Locale)
    : routing.defaultLocale;
}

function requestHost(requestHeaders: Headers): string | undefined {
  const forwardedHost = requestHeaders.get("x-forwarded-host")?.split(",")[0];
  const host = forwardedHost?.trim() || requestHeaders.get("host")?.trim();

  return host || undefined;
}

/**
 * Subscribe an email to the blog newsletter.
 *
 * Layered like the contact form: honeypot first, then a per-IP rate limit,
 * then Turnstile, and finally the unique email index. Failures return codes
 * only; the client renders the localized message.
 */
export async function subscribeToBlog(
  _previousState: SubscribeActionState,
  formData: FormData,
): Promise<SubscribeActionResult> {
  const locale = resolveActionLocale(formData.get("locale"));

  // Honeypot: report success so bots cannot tell they were filtered.
  if (String(formData.get("website") ?? "").trim().length > 0) {
    return { ok: true, code: "subscribed" };
  }

  const email = normalizeSubscriberEmail(String(formData.get("email") ?? ""));

  if (!isValidSubscriberEmail(email)) {
    return { ok: false, code: "invalid" };
  }

  const requestHeaders = await headers();
  const ip = getClientIp(requestHeaders);

  // App-level defense in depth. The Cloudflare edge rule is authoritative.
  if (!consumeBlogSubscribeRateLimit(ip)) {
    return { ok: false, code: "rate" };
  }

  const captchaValid = await verifyTurnstile({
    token: String(formData.get("turnstileToken") ?? ""),
    remoteIp: ip,
    expectedHostname: requestHost(requestHeaders),
    expectedAction: TURNSTILE_BLOG_SUBSCRIBE_ACTION,
  });

  if (!captchaValid) {
    return { ok: false, code: "captcha" };
  }

  try {
    const inserted = await subscribeBlogSubscriber(email, locale);

    return inserted
      ? { ok: true, code: "subscribed" }
      : { ok: true, code: "already" };
  } catch {
    // Never log the address itself.
    console.error("[blog-subscribe] failed to store subscriber");

    return { ok: false, code: "error" };
  }
}
