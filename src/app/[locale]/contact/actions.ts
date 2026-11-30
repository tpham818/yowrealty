"use server";

import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";

import { routing, type Locale } from "@/i18n/routing";
import { TURNSTILE_CONTACT_ACTION } from "@/lib/contact/config";
import { getClientIp } from "@/lib/contact/ip";
import { consumeContactRateLimit } from "@/lib/contact/rate-limit";
import {
  createContactSchema,
  parseContactFormData,
  type ContactValidationMessages,
} from "@/lib/contact/schema";
import { sendContactEmail } from "@/lib/contact/send";
import { verifyTurnstile } from "@/lib/contact/turnstile";
import type {
  ContactActionResult,
  ContactActionState,
} from "@/lib/contact/types";
import { getListingBySlug } from "@/lib/listings/repository";
import { absoluteUrl } from "@/lib/seo/site";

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

function logFailure(code: string, requestId: string) {
  // Never log messages, emails, names or IPs in production.
  console.warn("[contact] rejected", { requestId, result: code });
}

export async function submitContact(
  _previousState: ContactActionState,
  formData: FormData,
): Promise<ContactActionResult> {
  const requestId = crypto.randomUUID();
  const locale = resolveActionLocale(formData.get("locale"));
  const raw = parseContactFormData(formData);

  // Honeypot: bots get a plausible success and no email is sent.
  if (raw.website.trim().length > 0) {
    return { ok: true };
  }

  const t = await getTranslations({
    locale,
    namespace: "validation.contact",
  });
  const messages: ContactValidationMessages = {
    nameRequired: t("nameRequired"),
    nameTooShort: t("nameTooShort"),
    nameTooLong: t("nameTooLong"),
    emailRequired: t("emailRequired"),
    emailInvalid: t("emailInvalid"),
    phoneInvalid: t("phoneInvalid"),
    messageRequired: t("messageRequired"),
    messageTooShort: t("messageTooShort"),
    messageTooLong: t("messageTooLong"),
    consentRequired: t("consentRequired"),
    captchaRequired: t("captchaRequired"),
  };

  const parsed = createContactSchema(messages).safeParse(raw);

  if (!parsed.success) {
    return { ok: false, code: "validation" };
  }

  const requestHeaders = await headers();
  const ip = getClientIp(requestHeaders);

  // App-level defense in depth. The Cloudflare edge rule is authoritative.
  if (!consumeContactRateLimit(ip)) {
    logFailure("rate", requestId);

    return { ok: false, code: "rate" };
  }

  const captchaValid = await verifyTurnstile({
    token: parsed.data.turnstileToken,
    remoteIp: ip,
    expectedHostname: requestHost(requestHeaders),
    expectedAction: TURNSTILE_CONTACT_ACTION,
  });

  if (!captchaValid) {
    logFailure("captcha", requestId);

    return { ok: false, code: "captcha" };
  }

  const listingSlug = parsed.data.listingSlug;
  const listing =
    listingSlug.length > 0 ? await getListingBySlug(listingSlug) : null;

  const sent = await sendContactEmail({
    name: parsed.data.name,
    email: parsed.data.email,
    phone: parsed.data.phone,
    message: parsed.data.message,
    locale,
    listing: listing
      ? {
          title: listing.title[locale],
          url: absoluteUrl(`/${locale}/homes/${listing.slug}`),
        }
      : null,
    requestId,
  });

  if (!sent.ok) {
    return { ok: false, code: "send" };
  }

  return { ok: true };
}
