import "server-only";

import { headers } from "next/headers";

import { getClientIp } from "@/lib/contact/ip";

import { isAdminSessionValid, isSameOriginRequest } from "./auth";
import { getAdminLocale } from "./locale";
import type { AdminLocale, AdminMessages } from "./messages";
import { getAdminMessages } from "./messages";
import type { AdminFormState } from "./action-types";
import { consumeAdminWrite } from "./write-limit";
import type { AdminActionFailure, AdminActionResult } from "./types";
import type {
  AdminFieldIssues,
  AdminValidationCode,
  PublishProblem,
} from "./validation";

/**
 * Shared guards and localization for admin Server Actions.
 *
 * Every mutation re-checks the signed session and the request Origin here.
 * Middleware redirects browsers but is never treated as authorization.
 */

export interface AdminGuardSuccess {
  ok: true;
  locale: AdminLocale;
  t: AdminMessages;
}

export type AdminGuard = AdminGuardSuccess | AdminActionFailure;

export async function adminGuard(): Promise<AdminGuard> {
  const locale = await getAdminLocale();
  const t = getAdminMessages(locale);

  if (!(await isAdminSessionValid())) {
    return { ok: false, code: "unauthorized", message: t.common.unauthorized };
  }

  if (!(await isSameOriginRequest())) {
    return { ok: false, code: "unauthorized", message: t.common.unauthorized };
  }

  const ip = getClientIp(await headers());

  if (!consumeAdminWrite(ip)) {
    return { ok: false, code: "rate", message: t.common.error };
  }

  return { ok: true, locale, t };
}

export function isAdminGuardFailure(
  value: AdminGuard,
): value is AdminActionFailure {
  return value.ok === false;
}

export function isActionFailure(
  value: AdminActionResult<unknown>,
): value is AdminActionFailure {
  return value.ok === false;
}

export function validationMessage(
  t: AdminMessages,
  code: AdminValidationCode | "duplicateSlug" | "invalidJson",
): string {
  return t.validation[code] ?? t.common.error;
}

export function fieldErrorMessages(
  t: AdminMessages,
  issues: AdminFieldIssues,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(issues).map(([field, code]) => [
      field,
      validationMessage(t, code),
    ]),
  );
}

const PUBLISH_PROBLEM_KEYS: Record<
  PublishProblem,
  keyof AdminMessages["publish"]["problems"]
> = {
  title: "title",
  description: "description",
  address: "address",
  coords: "coords",
  price: "price",
  image: "image",
  floorPlan: "floorPlan",
  slug: "slug",
};

export function publishProblemMessages(
  t: AdminMessages,
  problems: readonly PublishProblem[],
): string[] {
  return problems.map(
    (problem) => t.publish.problems[PUBLISH_PROBLEM_KEYS[problem]],
  );
}

export function genericFailure(t: AdminMessages): AdminActionFailure {
  return { ok: false, code: "server", message: t.common.error };
}

/** Adapt an action failure to the `useActionState` form shape. */
export function toFormFailure(failure: AdminActionFailure): AdminFormState {
  return {
    status: "error",
    message: failure.message,
    fieldErrors: failure.fieldErrors ?? {},
  };
}
