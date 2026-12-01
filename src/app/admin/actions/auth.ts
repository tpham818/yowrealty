"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import {
  destroyAdminSession,
  establishAdminSession,
  isAdminConfigured,
  isSameOriginRequest,
} from "@/lib/admin/auth";
import { getAdminLocale, setAdminLocaleCookie } from "@/lib/admin/locale";
import { getAdminMessages, isAdminLocale } from "@/lib/admin/messages";
import { safeAdminPath, safeNextPath } from "@/lib/admin/navigation";
import { verifyAdminPassword } from "@/lib/admin/password";
import {
  checkAdminLoginLimit,
  clearAdminLoginFailures,
  recordAdminLoginFailure,
} from "@/lib/admin/rate-limit";
import { TURNSTILE_ADMIN_LOGIN_ACTION } from "@/lib/contact/config";
import { getClientIp } from "@/lib/contact/ip";
import { verifyTurnstile } from "@/lib/contact/turnstile";

/**
 * Admin authentication Server Actions (YOW-0015).
 *
 * Login is the only unauthenticated mutation. It is rate-limited per IP and
 * globally, requires Turnstile, checks the Origin, verifies the shared bcrypt
 * password and sets a signed stateless cookie. Errors are deliberately generic.
 */

export interface AdminLoginState {
  error: string | null;
}

function requestHost(requestHeaders: Headers): string | undefined {
  const forwardedHost = requestHeaders.get("x-forwarded-host")?.split(",")[0];
  const host = forwardedHost?.trim() || requestHeaders.get("host")?.trim();

  return host || undefined;
}

export async function loginAction(
  _previousState: AdminLoginState,
  formData: FormData,
): Promise<AdminLoginState> {
  const t = getAdminMessages(await getAdminLocale());

  if (!(await isSameOriginRequest())) {
    return { error: t.login.errors.invalid };
  }

  if (!isAdminConfigured()) {
    return { error: t.login.errors.config };
  }

  const requestHeaders = await headers();
  const ip = getClientIp(requestHeaders);
  const limit = checkAdminLoginLimit(ip);

  if (!limit.allowed) {
    return { error: t.login.errors.rate };
  }

  const password = String(formData.get("password") ?? "");
  const turnstileToken = String(formData.get("turnstileToken") ?? "");

  if (password.length === 0) {
    return { error: t.login.errors.validation };
  }

  // Verify the captcha before the password so a wrong password cannot be used
  // to probe the shared secret without solving the challenge.
  const captchaValid = await verifyTurnstile({
    token: turnstileToken,
    remoteIp: ip,
    expectedHostname: requestHost(requestHeaders),
    expectedAction: TURNSTILE_ADMIN_LOGIN_ACTION,
  });

  if (!captchaValid) {
    recordAdminLoginFailure(ip);

    return { error: t.login.errors.captcha };
  }

  const passwordValid = await verifyAdminPassword(password);

  if (!passwordValid) {
    recordAdminLoginFailure(ip);

    return { error: t.login.errors.invalid };
  }

  clearAdminLoginFailures(ip);
  await establishAdminSession();

  redirect(safeNextPath(String(formData.get("next") ?? "")));
}

export async function logoutAction(): Promise<void> {
  if (await isSameOriginRequest()) {
    await destroyAdminSession();
  }

  revalidatePath("/admin", "layout");
  redirect("/admin/login");
}

export async function setAdminLocaleAction(formData: FormData): Promise<void> {
  const requested = String(formData.get("locale") ?? "");
  const target = safeAdminPath(String(formData.get("path") ?? "/admin"));

  if (await isSameOriginRequest()) {
    if (isAdminLocale(requested)) {
      await setAdminLocaleCookie(requested);
    }

    revalidatePath("/admin", "layout");
  }

  redirect(target);
}
