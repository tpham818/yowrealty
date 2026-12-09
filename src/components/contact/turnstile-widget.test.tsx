import { createRef } from "react";
import { render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  TurnstileWidget,
  resetTurnstileLoaderForTests,
  type TurnstileApi,
  type TurnstileWidgetHandle,
} from "./turnstile-widget";

function fakeApi() {
  return {
    render: vi.fn<TurnstileApi["render"]>(() => "widget_1"),
    remove: vi.fn<TurnstileApi["remove"]>(),
    reset: vi.fn<TurnstileApi["reset"]>(),
  };
}

const props = {
  siteKey: "test-site-key",
  language: "vi",
  action: "contact",
  size: "flexible" as const,
  appearance: "interaction-only" as const,
  onSuccess: vi.fn(),
};

beforeEach(() => {
  resetTurnstileLoaderForTests();
  props.onSuccess.mockReset();
});

afterEach(() => {
  resetTurnstileLoaderForTests();
});

describe("TurnstileWidget", () => {
  it("renders explicitly, forwards the token and removes the widget on unmount", async () => {
    const api = fakeApi();
    window.turnstile = api;

    const { unmount } = render(<TurnstileWidget {...props} />);

    await waitFor(() => expect(api.render).toHaveBeenCalledOnce());

    const [container, options] = api.render.mock.calls[0]!;

    expect(container).toBeInstanceOf(HTMLElement);
    expect(options).toMatchObject({
      sitekey: "test-site-key",
      theme: "light",
      language: "vi",
      action: "contact",
      size: "flexible",
      appearance: "interaction-only",
    });

    options.callback?.("token-1");
    expect(props.onSuccess).toHaveBeenCalledWith("token-1");

    unmount();
    expect(api.remove).toHaveBeenCalledWith("widget_1");
  });

  it("does not render into a detached container if it unmounts while loading", async () => {
    const { unmount } = render(<TurnstileWidget {...props} />);
    const onLoad = window.onloadTurnstileCallback;

    expect(onLoad).toBeTypeOf("function");

    // Simulate the visitor navigating away before Cloudflare's script fires.
    unmount();

    const api = fakeApi();
    window.turnstile = api;
    onLoad?.();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(api.render).not.toHaveBeenCalled();
  });

  it("resets the current widget and tolerates an already-removed widget", async () => {
    const api = fakeApi();
    window.turnstile = api;
    const ref = createRef<TurnstileWidgetHandle>();

    render(<TurnstileWidget {...props} ref={ref} />);

    await waitFor(() => expect(api.render).toHaveBeenCalledOnce());

    ref.current?.reset();
    expect(api.reset).toHaveBeenCalledWith("widget_1");

    api.reset.mockImplementation(() => {
      throw new Error("Widget widget_1 to reset was not found.");
    });

    expect(() => ref.current?.reset()).not.toThrow();
  });

  it("reports a script failure without throwing", async () => {
    const onError = vi.fn();

    render(<TurnstileWidget {...props} onError={onError} />);

    // The script cannot load inside jsdom; drive the timeout path directly.
    window.onloadTurnstileCallback = undefined;
    const script = document.getElementById("cf-turnstile-script");
    script?.dispatchEvent(new Event("error"));

    await waitFor(() => expect(onError).toHaveBeenCalledWith("script"));
  });
});
