import { z } from "zod";

/**
 * Shared contact-form contract.
 *
 * This module is imported by the client form (for react-hook-form validation)
 * and by the Server Action (which re-validates every submission). It must never
 * import secrets or server-only modules.
 */

export const CONTACT_LIMITS = {
  name: { min: 2, max: 80 },
  phone: { min: 8, max: 20 },
  message: { min: 10, max: 2000 },
  listingSlug: { max: 200 },
} as const;

export interface ContactValidationMessages {
  nameRequired: string;
  nameTooShort: string;
  nameTooLong: string;
  emailRequired: string;
  emailInvalid: string;
  phoneInvalid: string;
  messageRequired: string;
  messageTooShort: string;
  messageTooLong: string;
  consentRequired: string;
  captchaRequired: string;
}

export interface ContactFormValues {
  name: string;
  email: string;
  phone: string;
  message: string;
  consent: boolean;
  /** Honeypot: must stay empty. */
  website: string;
  listingSlug: string;
  turnstileToken: string;
}

export function createContactSchema(messages: ContactValidationMessages) {
  const { name, phone, message, listingSlug } = CONTACT_LIMITS;

  return z.object({
    name: z
      .string()
      .trim()
      .superRefine((value, ctx) => {
        if (value.length === 0) {
          ctx.addIssue({ code: "custom", message: messages.nameRequired });
        } else if (value.length < name.min) {
          ctx.addIssue({ code: "custom", message: messages.nameTooShort });
        } else if (value.length > name.max) {
          ctx.addIssue({ code: "custom", message: messages.nameTooLong });
        }
      }),
    email: z
      .string()
      .trim()
      .superRefine((value, ctx) => {
        if (value.length === 0) {
          ctx.addIssue({ code: "custom", message: messages.emailRequired });
        } else if (!z.email().safeParse(value).success) {
          ctx.addIssue({ code: "custom", message: messages.emailInvalid });
        }
      }),
    phone: z
      .string()
      .trim()
      .superRefine((value, ctx) => {
        if (value.length === 0) {
          return;
        }

        const shape = /^[0-9+().\-\s]+$/;

        if (
          value.length < phone.min ||
          value.length > phone.max ||
          !shape.test(value)
        ) {
          ctx.addIssue({ code: "custom", message: messages.phoneInvalid });
        }
      }),
    message: z
      .string()
      .trim()
      .superRefine((value, ctx) => {
        if (value.length === 0) {
          ctx.addIssue({ code: "custom", message: messages.messageRequired });
        } else if (value.length < message.min) {
          ctx.addIssue({ code: "custom", message: messages.messageTooShort });
        } else if (value.length > message.max) {
          ctx.addIssue({ code: "custom", message: messages.messageTooLong });
        }
      }),
    consent: z.boolean().refine((value) => value, {
      message: messages.consentRequired,
    }),
    website: z.string(),
    listingSlug: z.string().trim().max(listingSlug.max),
    turnstileToken: z.string().trim().min(1, {
      message: messages.captchaRequired,
    }),
  });
}

/** Read the raw values the form posts. The honeypot is checked separately. */
export function parseContactFormData(formData: FormData): ContactFormValues {
  const consent = formData.get("consent");

  return {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    message: String(formData.get("message") ?? ""),
    consent: consent === "on" || consent === "true",
    website: String(formData.get("website") ?? ""),
    listingSlug: String(formData.get("listingSlug") ?? ""),
    turnstileToken: String(formData.get("turnstileToken") ?? ""),
  };
}
