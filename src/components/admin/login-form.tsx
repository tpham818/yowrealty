"use client";

import {
  useActionState,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { loginAction, type AdminLoginState } from "@/app/admin/actions/auth";
import { SubmitButton } from "@/components/admin/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  TurnstileWidget,
  type TurnstileWidgetHandle,
} from "@/components/contact/turnstile-widget";
import type { AdminLocale, AdminMessages } from "@/lib/admin/messages";
import { TURNSTILE_ADMIN_LOGIN_ACTION } from "@/lib/contact/config";

export interface LoginFormProps {
  t: AdminMessages;
  locale: AdminLocale;
  nextPath: string;
  siteKey: string;
  configured: boolean;
}

const INITIAL: AdminLoginState = { error: null };

export function LoginForm({
  t,
  locale,
  nextPath,
  siteKey,
  configured,
}: LoginFormProps) {
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstileRef = useRef<TurnstileWidgetHandle | null>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    passwordRef.current?.focus();
  }, []);

  // A Turnstile token is single use; reset it after every rejected attempt so
  // the next submission can succeed. Resetting inside the action (rather than
  // in an effect) keeps this out of a render cascade.
  const submitAction = useCallback(
    async (
      previousState: AdminLoginState,
      formData: FormData,
    ): Promise<AdminLoginState> => {
      const result = await loginAction(previousState, formData);

      if (result.error) {
        turnstileRef.current?.reset();
        setTurnstileToken("");
      }

      return result;
    },
    [],
  );

  const [state, formAction] = useActionState(submitAction, INITIAL);

  const captchaAvailable = siteKey.length > 0;
  const disabled = !configured || !captchaAvailable;

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="next" value={nextPath} />

      <div className="space-y-2">
        <Label htmlFor="admin-password">{t.login.password}</Label>
        <Input
          ref={passwordRef}
          id="admin-password"
          name="password"
          type="password"
          autoComplete="current-password"
          className="min-h-11"
          aria-invalid={state.error ? true : undefined}
          aria-describedby="admin-password-hint"
          disabled={disabled}
        />
        <p id="admin-password-hint" className="text-xs text-muted-foreground">
          {t.login.passwordHint}
        </p>
      </div>

      <input type="hidden" name="turnstileToken" value={turnstileToken} />

      <div className="space-y-2">
        <p className="text-sm font-medium">{t.login.captchaLabel}</p>

        {captchaAvailable ? (
          <TurnstileWidget
            ref={turnstileRef}
            siteKey={siteKey}
            language={locale}
            action={TURNSTILE_ADMIN_LOGIN_ACTION}
            onSuccess={setTurnstileToken}
            onExpire={() => setTurnstileToken("")}
            onError={() => setTurnstileToken("")}
            className="min-h-[65px]"
          />
        ) : (
          <p role="alert" className="text-sm text-destructive">
            {t.login.captchaUnavailable}
          </p>
        )}
      </div>

      {state.error ? (
        <p
          role="alert"
          aria-live="assertive"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          {state.error}
        </p>
      ) : null}

      <SubmitButton
        size="lg"
        className="min-h-11 w-full"
        disabled={disabled || turnstileToken.length === 0}
        pendingLabel={t.login.submitting}
      >
        {t.login.submit}
      </SubmitButton>
    </form>
  );
}
