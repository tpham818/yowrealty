/**
 * Result codes shared by the newsletter server action and the client form.
 * The client owns the copy, so the action never returns translated strings.
 */

export type SubscribeSuccessCode = "subscribed" | "already";

export type SubscribeFailureCode = "invalid" | "rate" | "captcha" | "error";

export type SubscribeActionResult =
  | { ok: true; code: SubscribeSuccessCode }
  | { ok: false; code: SubscribeFailureCode };

export type SubscribeActionState = SubscribeActionResult | null;
