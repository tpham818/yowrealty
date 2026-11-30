import { act, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import enMessages from "@/messages/en.json";
import viMessages from "@/messages/vi.json";

import { SearchInput } from "./search-input";

const MESSAGES = { vi: viMessages, en: enMessages } as const;

function renderInput(
  props: { value?: string; onChange: (query: string | null) => void },
  locale: "vi" | "en" = "vi",
) {
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      <SearchInput {...props} />
    </NextIntlClientProvider>,
  );
}

describe("SearchInput", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("updates the query once, 300ms after the last keystroke", () => {
    const onChange = vi.fn();
    renderInput({ onChange });

    const input = screen.getByRole("searchbox");

    fireEvent.change(input, { target: { value: "m" } });
    act(() => vi.advanceTimersByTime(100));
    fireEvent.change(input, { target: { value: "my khe" } });
    act(() => vi.advanceTimersByTime(299));

    expect(onChange).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(1));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("my khe");
  });

  it("commits immediately on submit", () => {
    const onChange = vi.fn();
    renderInput({ onChange });

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "villa" },
    });
    fireEvent.submit(screen.getByRole("search"));

    expect(onChange).toHaveBeenCalledWith("villa");
  });

  it("clears the query immediately", () => {
    const onChange = vi.fn();
    renderInput({ value: "villa", onChange });

    fireEvent.click(screen.getByRole("button", { name: "Xóa từ khóa" }));

    expect(onChange).toHaveBeenCalledWith(null);
    expect(screen.getByRole("searchbox")).toHaveValue("");
  });

  it("trims and clears an existing query", () => {
    const onChange = vi.fn();
    renderInput({ value: "villa", onChange });

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "   " },
    });
    fireEvent.submit(screen.getByRole("search"));

    expect(onChange).toHaveBeenCalledWith(null);
  });
});
