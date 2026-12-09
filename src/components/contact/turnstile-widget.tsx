"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  type ComponentPropsWithoutRef,
} from "react";

/**
 * Minimal explicit-render Turnstile widget.
 *
 * `@marsidev/react-turnstile` keeps script readiness in module-level state. If
 * a visitor navigates away while the script is still loading, that state can
 * get stuck and the next mount never renders. This wrapper owns the lifecycle
 * instead: it never renders into a detached container, tolerates a missing
 * widget on cleanup, and reuses the loaded script across navigations.
 */

export interface TurnstileRenderOptions {
  sitekey: string;
  theme?: "auto" | "light" | "dark";
  language?: string;
  action?: string;
  size?: "normal" | "compact" | "flexible";
  /** `interaction-only` hides the widget unless a challenge needs input. */
  appearance?: "always" | "execute" | "interaction-only";
  callback?: (token: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: (errorCode: string) => boolean | void;
}

export interface TurnstileApi {
  render: (
    container: HTMLElement | string,
    options: TurnstileRenderOptions,
  ) => string | null | undefined;
  remove: (widgetId: string) => void;
  reset: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
    onloadTurnstileCallback?: () => void;
  }
}

const SCRIPT_ID = "cf-turnstile-script";
const SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onloadTurnstileCallback";
const SCRIPT_TIMEOUT_MS = 15_000;

let scriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Turnstile is client-only."));
  }

  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }

  if (scriptPromise) {
    return scriptPromise;
  }

  scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    let settled = false;

    const clear = () => {
      if (timeout !== undefined) {
        window.clearTimeout(timeout);
      }

      if (poll !== undefined) {
        window.clearInterval(poll);
      }

      if (window.onloadTurnstileCallback === onLoad) {
        delete window.onloadTurnstileCallback;
      }
    };

    const succeed = () => {
      if (settled || !window.turnstile) {
        return;
      }

      settled = true;
      clear();
      resolve(window.turnstile);
    };

    const fail = () => {
      if (settled) {
        return;
      }

      settled = true;
      clear();
      scriptPromise = null;
      reject(new Error("Turnstile script failed to load."));
    };

    function onLoad() {
      succeed();
    }

    // Cloudflare invokes this global once the script executes. Register it
    // before injecting the script so a fast response cannot race us.
    window.onloadTurnstileCallback = onLoad;
    const timeout = window.setTimeout(fail, SCRIPT_TIMEOUT_MS);
    const poll = window.setInterval(() => {
      if (window.turnstile) {
        succeed();
      }
    }, 100);

    if (document.getElementById(SCRIPT_ID)) {
      return;
    }

    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.addEventListener(
      "error",
      () => {
        script.remove();
        fail();
      },
      { once: true },
    );
    document.head.appendChild(script);
  });

  return scriptPromise;
}

export interface TurnstileWidgetHandle {
  reset: () => void;
}

export interface TurnstileWidgetProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "children" | "onError"
> {
  siteKey: string;
  language?: string;
  action?: string;
  size?: TurnstileRenderOptions["size"];
  appearance?: TurnstileRenderOptions["appearance"];
  onSuccess: (token: string) => void;
  onExpire?: () => void;
  onError?: (errorCode: string) => void;
}

export const TurnstileWidget = forwardRef<
  TurnstileWidgetHandle,
  TurnstileWidgetProps
>(function TurnstileWidget(
  {
    siteKey,
    language,
    action,
    size,
    appearance,
    onSuccess,
    onExpire,
    onError,
    className,
    ...rest
  },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | undefined>(undefined);
  const callbacksRef = useRef({ onSuccess, onExpire, onError });

  useEffect(() => {
    callbacksRef.current = { onSuccess, onExpire, onError };
  }, [onSuccess, onExpire, onError]);

  useImperativeHandle(
    ref,
    () => ({
      reset() {
        const widgetId = widgetIdRef.current;

        if (!widgetId || !window.turnstile) {
          return;
        }

        try {
          window.turnstile.reset(widgetId);
        } catch {
          // The widget was already removed (for example during navigation).
        }
      },
    }),
    [],
  );

  useEffect(() => {
    let cancelled = false;

    loadTurnstile()
      .then((api) => {
        if (cancelled || !containerRef.current) {
          return;
        }

        let widgetId: string | null | undefined;

        try {
          widgetId = api.render(containerRef.current, {
            sitekey: siteKey,
            theme: "light",
            language,
            action,
            size,
            appearance,
            callback: (token) => {
              if (!cancelled) {
                callbacksRef.current.onSuccess(token);
              }
            },
            "expired-callback": () => {
              if (!cancelled) {
                callbacksRef.current.onExpire?.();
              }
            },
            "error-callback": (errorCode) => {
              if (!cancelled) {
                callbacksRef.current.onError?.(errorCode);
              }

              // Tell Turnstile the error was handled so it does not throw.
              return true;
            },
          });
        } catch {
          if (!cancelled) {
            callbacksRef.current.onError?.("render");
          }

          return;
        }

        if (widgetId) {
          widgetIdRef.current = widgetId;
        } else if (!cancelled) {
          callbacksRef.current.onError?.("render");
        }
      })
      .catch(() => {
        if (!cancelled) {
          callbacksRef.current.onError?.("script");
        }
      });

    return () => {
      cancelled = true;

      const widgetId = widgetIdRef.current;
      widgetIdRef.current = undefined;

      if (widgetId && window.turnstile) {
        try {
          window.turnstile.remove(widgetId);
        } catch {
          // Already gone; navigating away must never block the router.
        }
      }
    };
  }, [siteKey, language, action, size, appearance]);

  return <div ref={containerRef} className={className} {...rest} />;
});

/** Test helper: clear the loader cache and any injected script. */
export function resetTurnstileLoaderForTests() {
  scriptPromise = null;
  delete window.turnstile;
  delete window.onloadTurnstileCallback;
  document.getElementById(SCRIPT_ID)?.remove();
}
