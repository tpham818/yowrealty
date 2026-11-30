"use client";

import {
  useActionState,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { CheckCircle2Icon, HomeIcon, Loader2Icon } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";

import { submitContact } from "@/app/[locale]/contact/actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import {
  CONTACT_LIMITS,
  createContactSchema,
  type ContactFormValues,
} from "@/lib/contact/schema";
import {
  TURNSTILE_CONTACT_ACTION,
  getTurnstileSiteKey,
} from "@/lib/contact/config";
import type {
  ContactActionState,
  ContactFailureCode,
  ContactListingContext,
} from "@/lib/contact/types";
import { cn } from "@/lib/utils";

export interface ContactFormProps {
  locale: Locale;
  listing: ContactListingContext | null;
  /** Phone fallback shown when sending fails. */
  phone: string;
}

const fieldFocus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

function RequiredMark() {
  return (
    <span aria-hidden="true" className="text-destructive">
      *
    </span>
  );
}

export function ContactForm({ locale, listing, phone }: ContactFormProps) {
  const t = useTranslations("contact.form");
  const successT = useTranslations("contact.success");
  const validationT = useTranslations("validation.contact");
  const [sent, setSent] = useState(false);
  const successHeadingRef = useRef<HTMLHeadingElement>(null);
  const turnstileRef = useRef<TurnstileInstance | undefined>(undefined);
  const captchaLabelId = useId();
  const siteKey = getTurnstileSiteKey();
  const captchaAvailable = siteKey.length > 0;

  const submitWithSuccess = useCallback(
    async (previousState: ContactActionState, data: FormData) => {
      const result = await submitContact(previousState, data);

      if (result.ok) {
        setSent(true);
      }

      return result;
    },
    [],
  );

  const [state, formAction, actionPending] = useActionState<
    ContactActionState,
    FormData
  >(submitWithSuccess, null);
  const [isTransitionPending, startTransition] = useTransition();
  const pending = isTransitionPending || actionPending;

  const schema = useMemo(
    () =>
      createContactSchema({
        nameRequired: validationT("nameRequired"),
        nameTooShort: validationT("nameTooShort"),
        nameTooLong: validationT("nameTooLong"),
        emailRequired: validationT("emailRequired"),
        emailInvalid: validationT("emailInvalid"),
        phoneInvalid: validationT("phoneInvalid"),
        messageRequired: validationT("messageRequired"),
        messageTooShort: validationT("messageTooShort"),
        messageTooLong: validationT("messageTooLong"),
        consentRequired: validationT("consentRequired"),
        captchaRequired: validationT("captchaRequired"),
      }),
    [validationT],
  );

  const form = useForm<ContactFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      message: "",
      consent: false,
      website: "",
      listingSlug: listing?.slug ?? "",
      turnstileToken: "",
    },
    shouldFocusError: true,
  });

  const message = useWatch({ control: form.control, name: "message" }) ?? "";
  const messageLength = message.length;

  const errorMessages: Record<ContactFailureCode, string> = {
    validation: t("errors.validation"),
    captcha: t("errors.captcha"),
    rate: t("errors.rate", { phone }),
    send: t("errors.send", { phone }),
  };

  const errorMessage = state && !state.ok ? errorMessages[state.code] : null;

  useEffect(() => {
    form.setValue("listingSlug", listing?.slug ?? "");
  }, [form, listing?.slug]);

  useEffect(() => {
    if (state && !state.ok) {
      turnstileRef.current?.reset();
      form.setValue("turnstileToken", "");
    }
  }, [form, state]);

  useEffect(() => {
    if (sent) {
      successHeadingRef.current?.focus();
    }
  }, [sent]);

  function handleReset() {
    form.reset();
    setSent(false);
  }

  function onSubmit(values: ContactFormValues) {
    const data = new FormData();

    data.set("name", values.name);
    data.set("email", values.email);
    data.set("phone", values.phone);
    data.set("message", values.message);
    data.set("consent", values.consent ? "on" : "off");
    data.set("website", values.website);
    data.set("listingSlug", listing?.slug ?? "");
    data.set("turnstileToken", values.turnstileToken);
    data.set("locale", locale);

    startTransition(() => formAction(data));
  }

  if (sent) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-2xl border border-border bg-card p-6 shadow-card sm:p-8"
      >
        <span className="inline-flex size-11 items-center justify-center rounded-full bg-accent text-brand">
          <CheckCircle2Icon aria-hidden="true" className="size-6" />
        </span>
        <h2
          ref={successHeadingRef}
          tabIndex={-1}
          className="mt-4 font-display text-2xl font-semibold text-ink outline-none"
        >
          {successT("title")}
        </h2>
        <p className="mt-2 text-muted-foreground">{successT("description")}</p>
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="mt-6 min-h-11"
          onClick={handleReset}
        >
          {successT("reset")}
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-card sm:p-8">
      <div className="space-y-2">
        <h2 className="font-display text-2xl font-semibold text-ink">
          {t("title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
      </div>

      {listing ? (
        <div className="mt-5 flex flex-wrap items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
          <HomeIcon
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
          <span className="text-muted-foreground">{t("regardingLabel")}</span>
          <Link
            href={`/homes/${listing.slug}`}
            className={cn(
              "rounded-sm font-medium text-ink underline-offset-4 hover:underline",
              fieldFocus,
            )}
          >
            {listing.title}
          </Link>
        </div>
      ) : null}

      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
          className="mt-6 space-y-5"
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t("name")}
                    <RequiredMark />
                  </FormLabel>
                  <FormControl>
                    <Input
                      autoComplete="name"
                      className="min-h-11"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t("email")}
                    <RequiredMark />
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      className="min-h-11"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {t("phone")}
                  <span className="font-normal text-muted-foreground">
                    ({t("optional")})
                  </span>
                </FormLabel>
                <FormControl>
                  <Input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    className="min-h-11"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="message"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {t("message")}
                  <RequiredMark />
                </FormLabel>
                <FormControl>
                  <Textarea
                    rows={5}
                    maxLength={CONTACT_LIMITS.message.max}
                    className="min-h-32"
                    {...field}
                  />
                </FormControl>
                <FormDescription className="flex items-center justify-between gap-4">
                  <span>{t("messageHint")}</span>
                  <span aria-live="polite" className="shrink-0 tabular-nums">
                    {t("characterCount", {
                      count: messageLength,
                      max: CONTACT_LIMITS.message.max,
                    })}
                  </span>
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="consent"
            render={({ field }) => (
              <FormItem className="gap-2">
                <div className="flex items-start gap-3">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={(checked) =>
                        field.onChange(checked === true)
                      }
                      onBlur={field.onBlur}
                      name={field.name}
                      className="mt-0.5 size-5"
                    />
                  </FormControl>
                  <FormLabel className="items-start text-sm leading-relaxed font-normal">
                    <RequiredMark />
                    {t.rich("consent", {
                      privacy: (chunks) => (
                        <Link
                          href="/privacy"
                          className={cn(
                            "rounded-sm font-medium text-ink underline underline-offset-4",
                            fieldFocus,
                          )}
                        >
                          {chunks}
                        </Link>
                      ),
                    })}
                  </FormLabel>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="sr-only" aria-hidden="true">
            <label htmlFor="contact-website">Website</label>
            <input
              id="contact-website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              {...form.register("website")}
            />
          </div>

          <FormField
            control={form.control}
            name="turnstileToken"
            render={({ field }) => (
              <FormItem>
                <p id={captchaLabelId} className="text-sm font-medium">
                  {t("captchaLabel")}
                </p>
                <FormControl>
                  {captchaAvailable ? (
                    <Turnstile
                      ref={turnstileRef}
                      siteKey={siteKey}
                      aria-labelledby={captchaLabelId}
                      options={{
                        theme: "light",
                        language: locale,
                        action: TURNSTILE_CONTACT_ACTION,
                      }}
                      onSuccess={(token) => field.onChange(token)}
                      onExpire={() => field.onChange("")}
                      onError={() => field.onChange("")}
                      className="min-h-[65px]"
                    />
                  ) : (
                    <p role="alert" className="text-sm text-destructive">
                      {t("captchaUnavailable")}
                    </p>
                  )}
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="space-y-4">
            {errorMessage ? (
              <p
                role="alert"
                aria-live="assertive"
                className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
              >
                {errorMessage}
              </p>
            ) : null}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground">
                {t("requiredHint")}
              </p>
              <Button
                type="submit"
                size="lg"
                disabled={pending || !captchaAvailable}
                className="min-h-11 w-full sm:w-auto"
              >
                {pending ? (
                  <>
                    <Loader2Icon
                      aria-hidden="true"
                      className="animate-spin motion-reduce:animate-none"
                    />
                    {t("submitting")}
                  </>
                ) : (
                  t("submit")
                )}
              </Button>
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
}
