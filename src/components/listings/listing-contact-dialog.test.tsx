import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import enMessages from "@/messages/en.json";
import viMessages from "@/messages/vi.json";

import { ListingContactDialog } from "./listing-contact-dialog";

vi.mock("@/components/contact/contact-form", async () => {
  const React = await import("react");

  function MockContactForm() {
    return React.createElement("input", {
      "aria-label": "message",
      name: "name",
    });
  }

  return { ContactForm: MockContactForm };
});

vi.mock("@/i18n/navigation", async () => {
  const React = await import("react");

  function MockLink({
    href,
    children,
    ...props
  }: {
    href: string;
    children?: ReactNode;
  } & AnchorHTMLAttributes<HTMLAnchorElement>) {
    return React.createElement("a", { ...props, href }, children);
  }

  return { Link: MockLink };
});

const MESSAGES = { vi: viMessages, en: enMessages } as const;

function renderDialog(locale: "vi" | "en" = "vi") {
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      <ListingContactDialog
        locale={locale}
        listing={{ slug: "villa-my-khe", title: "Villa My Khe" }}
        phone="+84 903 129 374"
        triggerLabel={locale === "vi" ? "Liên hệ" : "Contact"}
        triggerHref="/contact?listing=villa-my-khe"
      />
    </NextIntlClientProvider>,
  );
}

describe("ListingContactDialog", () => {
  it("does not mount the form until the visitor asks to contact", async () => {
    const user = userEvent.setup();
    renderDialog("vi");

    const trigger = screen.getByRole("link", { name: "Liên hệ" });

    expect(trigger).toHaveAttribute("href", "/contact?listing=villa-my-khe");
    expect(
      screen.queryByRole("textbox", { name: "message" }),
    ).not.toBeInTheDocument();

    await user.click(trigger);

    expect(
      await screen.findByRole("textbox", { name: "message" }),
    ).toBeInTheDocument();
  });

  it("closes the drawer when the explicit close button is pressed", async () => {
    const user = userEvent.setup();
    renderDialog("vi");

    await user.click(screen.getByRole("link", { name: "Liên hệ" }));
    await screen.findByRole("textbox", { name: "message" });

    await user.click(
      screen.getByRole("button", { name: "Đóng biểu mẫu liên hệ" }),
    );

    await waitFor(() => {
      expect(
        screen.queryByRole("textbox", { name: "message" }),
      ).not.toBeInTheDocument();
    });
  });

  it("uses the localized close label in English", async () => {
    const user = userEvent.setup();
    renderDialog("en");

    await user.click(screen.getByRole("link", { name: "Contact" }));
    await screen.findByRole("textbox", { name: "message" });

    expect(
      screen.getByRole("button", { name: "Close contact form" }),
    ).toBeInTheDocument();
  });
});
