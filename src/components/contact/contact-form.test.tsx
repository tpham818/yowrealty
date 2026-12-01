import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/routing";

import enMessages from "@/messages/en.json";
import viMessages from "@/messages/vi.json";

import { ContactForm } from "./contact-form";

const mocks = vi.hoisted(() => ({
  submitContact: vi.fn(),
}));

vi.mock("@/app/[locale]/contact/actions", () => ({
  submitContact: mocks.submitContact,
}));

// Auto-solve Turnstile so the form reaches validation/submission.
vi.mock("./turnstile-widget", async () => {
  const React = await import("react");

  type MockTurnstileProps = {
    onSuccess?: (token: string) => void;
  };

  const TurnstileWidget = React.forwardRef<
    { reset: () => void },
    MockTurnstileProps
  >(function MockTurnstile(props, ref) {
    const latest = React.useRef(props);
    latest.current = props;

    React.useImperativeHandle(ref, () => ({ reset: () => {} }));
    React.useEffect(() => {
      latest.current.onSuccess?.("mock-turnstile-token");
    }, []);

    return React.createElement("div", { "data-testid": "turnstile" });
  });

  return { TurnstileWidget };
});

vi.mock("@/i18n/navigation", async () => {
  const React = await import("react");
  const { useLocale } = await import("next-intl");

  function MockLink({
    href,
    children,
    ...props
  }: {
    href: string;
    children?: ReactNode;
  } & AnchorHTMLAttributes<HTMLAnchorElement>) {
    const locale = useLocale();

    return React.createElement(
      "a",
      { ...props, href: `/${locale}${href}` },
      children,
    );
  }

  return { Link: MockLink };
});

const MESSAGES = { vi: viMessages, en: enMessages } as const;
const PHONE = "+84 236 000 0000";

function renderForm(locale: Locale = "vi") {
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      <ContactForm locale={locale} listing={null} phone={PHONE} />
    </NextIntlClientProvider>,
  );
}

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(
    screen.getByRole("textbox", { name: /Họ và tên/ }),
    "Nguyen Van An",
  );
  await user.type(
    screen.getByRole("textbox", { name: /Email/ }),
    "visitor@example.com",
  );
  await user.type(
    screen.getByRole("textbox", { name: /Nội dung/ }),
    "I would like more information about this home.",
  );
}

beforeEach(() => {
  mocks.submitContact.mockReset().mockResolvedValue({ ok: true });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ContactForm", () => {
  it("renders localized required-field errors and focuses the first one", async () => {
    const user = userEvent.setup();
    renderForm("vi");

    await user.click(
      screen.getByRole("button", {
        name: viMessages.contact.form.submit,
      }),
    );

    expect(
      await screen.findByText(viMessages.validation.contact.nameRequired),
    ).toBeInTheDocument();
    expect(
      screen.getByText(viMessages.validation.contact.emailRequired),
    ).toBeInTheDocument();
    expect(
      screen.getByText(viMessages.validation.contact.messageRequired),
    ).toBeInTheDocument();

    expect(screen.getByRole("textbox", { name: /Họ và tên/ })).toHaveFocus();
  });

  it("shows the localized failure message and keeps the values", async () => {
    mocks.submitContact.mockResolvedValue({ ok: false, code: "send" });
    const user = userEvent.setup();
    renderForm("vi");

    await fillValidForm(user);
    await user.click(
      screen.getByRole("button", {
        name: viMessages.contact.form.submit,
      }),
    );

    expect(
      await screen.findByText(
        viMessages.contact.form.errors.send.replace("{phone}", PHONE),
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /Họ và tên/ })).toHaveValue(
      "Nguyen Van An",
    );
  });

  it("replaces the form with a confirmation panel and can reset", async () => {
    const user = userEvent.setup();
    renderForm("vi");

    await fillValidForm(user);
    await user.click(
      screen.getByRole("button", {
        name: viMessages.contact.form.submit,
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: viMessages.contact.success.title,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(viMessages.contact.success.description),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("textbox", { name: /Họ và tên/ }),
    ).not.toBeInTheDocument();

    expect(mocks.submitContact).toHaveBeenCalledOnce();

    const sentData = mocks.submitContact.mock.calls[0]![1] as FormData;

    expect(sentData.get("name")).toBe("Nguyen Van An");
    expect(sentData.get("turnstileToken")).toBe("mock-turnstile-token");
    expect(sentData.get("locale")).toBe("vi");

    await user.click(
      screen.getByRole("button", {
        name: viMessages.contact.success.reset,
      }),
    );

    expect(screen.getByRole("textbox", { name: /Họ và tên/ })).toHaveValue("");
  });

  it("submits inside a transition without React useActionState warnings", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const user = userEvent.setup();
    renderForm("vi");

    await fillValidForm(user);
    await user.click(
      screen.getByRole("button", {
        name: viMessages.contact.form.submit,
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: viMessages.contact.success.title,
      }),
    ).toBeInTheDocument();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("shows the implied-consent notice with a privacy link", () => {
    renderForm("vi");

    expect(
      screen.getByText(/Khi nhấn Gửi tin nhắn, bạn đồng ý với/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Chính sách quyền riêng tư" }),
    ).toHaveAttribute("href", "/vi/privacy");
  });

  it("renders in English", async () => {
    const user = userEvent.setup();
    renderForm("en");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.contact.form.submit,
      }),
    );

    expect(
      await screen.findByText(enMessages.validation.contact.nameRequired),
    ).toBeInTheDocument();
  });

  it("shows the listing context chip", async () => {
    render(
      <NextIntlClientProvider locale="vi" messages={viMessages}>
        <ContactForm
          locale="vi"
          listing={{ slug: "villa-my-khe", title: "Biệt thự Mỹ Khê" }}
          phone={PHONE}
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText("Biệt thự Mỹ Khê")).toHaveAttribute(
      "href",
      "/vi/homes/villa-my-khe",
    );
  });
});
