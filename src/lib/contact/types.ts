/** Result codes the contact form client can localize. */
export type ContactFailureCode = "captcha" | "rate" | "send" | "validation";

export type ContactActionResult =
  { ok: true } | { ok: false; code: ContactFailureCode };

/** `useActionState` starts from `null`, so the form can tell idle from failure. */
export type ContactActionState = ContactActionResult | null;

/** Validated listing context carried from a property detail page. */
export interface ContactListingContext {
  slug: string;
  title: string;
}
