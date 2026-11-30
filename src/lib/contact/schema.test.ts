import { describe, expect, it } from "vitest";

import {
  CONTACT_LIMITS,
  createContactSchema,
  parseContactFormData,
  type ContactValidationMessages,
} from "./schema";

const messages: ContactValidationMessages = {
  nameRequired: "name-required",
  nameTooShort: "name-too-short",
  nameTooLong: "name-too-long",
  emailRequired: "email-required",
  emailInvalid: "email-invalid",
  phoneInvalid: "phone-invalid",
  messageRequired: "message-required",
  messageTooShort: "message-too-short",
  messageTooLong: "message-too-long",
  consentRequired: "consent-required",
  captchaRequired: "captcha-required",
};

const schema = createContactSchema(messages);

const validValues = {
  name: "Nguyen Van An",
  email: "an@example.com",
  phone: "+84 912 345 678",
  message: "I would like more information about this home.",
  consent: true,
  website: "",
  listingSlug: "",
  turnstileToken: "turnstile-token",
};

function issueFor(
  values: Record<string, unknown>,
  field: string,
): string | undefined {
  const result = schema.safeParse({ ...validValues, ...values });

  if (result.success) {
    return undefined;
  }

  return result.error.issues.find((issue) => issue.path[0] === field)?.message;
}

describe("contact schema", () => {
  it("accepts a valid submission", () => {
    const result = schema.safeParse(validValues);

    expect(result.success).toBe(true);
    expect(result.success ? result.data.name : "").toBe("Nguyen Van An");
  });

  it("trims surrounding whitespace", () => {
    const result = schema.safeParse({
      ...validValues,
      name: "  Nguyen Van An  ",
      email: "  an@example.com  ",
      phone: "  +84 912 345 678  ",
      message: "  I would like more information.  ",
    });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.name).toBe("Nguyen Van An");
      expect(result.data.email).toBe("an@example.com");
      expect(result.data.phone).toBe("+84 912 345 678");
      expect(result.data.message).toBe("I would like more information.");
    }
  });

  it("requires a name and enforces its bounds", () => {
    expect(issueFor({ name: "" }, "name")).toBe(messages.nameRequired);
    expect(issueFor({ name: "A" }, "name")).toBe(messages.nameTooShort);
    expect(
      issueFor({ name: "A".repeat(CONTACT_LIMITS.name.max + 1) }, "name"),
    ).toBe(messages.nameTooLong);
  });

  it("requires a valid email", () => {
    expect(issueFor({ email: "" }, "email")).toBe(messages.emailRequired);
    expect(issueFor({ email: "not-an-email" }, "email")).toBe(
      messages.emailInvalid,
    );
    expect(issueFor({ email: "an@example" }, "email")).toBe(
      messages.emailInvalid,
    );
  });

  it("accepts an empty phone but validates a provided one", () => {
    expect(issueFor({ phone: "" }, "phone")).toBeUndefined();
    expect(issueFor({ phone: "1234567" }, "phone")).toBe(messages.phoneInvalid);
    expect(issueFor({ phone: "123456789012345678901" }, "phone")).toBe(
      messages.phoneInvalid,
    );
    expect(issueFor({ phone: "0905 123 456" }, "phone")).toBeUndefined();
    expect(issueFor({ phone: "+84 (0) 905 123 456" }, "phone")).toBeUndefined();
    expect(issueFor({ phone: "call-me" }, "phone")).toBe(messages.phoneInvalid);
  });

  it("requires a message between the configured bounds", () => {
    expect(issueFor({ message: "" }, "message")).toBe(messages.messageRequired);
    expect(issueFor({ message: "short" }, "message")).toBe(
      messages.messageTooShort,
    );
    expect(
      issueFor(
        { message: "A".repeat(CONTACT_LIMITS.message.max + 1) },
        "message",
      ),
    ).toBe(messages.messageTooLong);
  });

  it("requires consent and a Turnstile token", () => {
    expect(issueFor({ consent: false }, "consent")).toBe(
      messages.consentRequired,
    );
    expect(issueFor({ turnstileToken: "" }, "turnstileToken")).toBe(
      messages.captchaRequired,
    );
  });

  it("accepts an optional listing slug", () => {
    expect(issueFor({ listingSlug: "" }, "listingSlug")).toBeUndefined();
    expect(
      issueFor(
        { listingSlug: "a".repeat(CONTACT_LIMITS.listingSlug.max) },
        "listingSlug",
      ),
    ).toBeUndefined();
    expect(
      issueFor(
        { listingSlug: "a".repeat(CONTACT_LIMITS.listingSlug.max + 1) },
        "listingSlug",
      ),
    ).toBeDefined();
  });

  it("parses FormData, including checkbox values", () => {
    const formData = new FormData();
    formData.set("name", "Nguyen Van An");
    formData.set("email", "an@example.com");
    formData.set("phone", "0905 123 456");
    formData.set("message", "I would like more information.");
    formData.set("consent", "on");
    formData.set("website", "");
    formData.set("listingSlug", "my-khe-villa");
    formData.set("turnstileToken", "token");

    expect(parseContactFormData(formData)).toEqual({
      name: "Nguyen Van An",
      email: "an@example.com",
      phone: "0905 123 456",
      message: "I would like more information.",
      consent: true,
      website: "",
      listingSlug: "my-khe-villa",
      turnstileToken: "token",
    });
  });
});
