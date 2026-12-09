import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { isGoogleMapsLink, MarkdownContent } from "./markdown-content";

describe("isGoogleMapsLink", () => {
  it("matches Google Maps search and place links", () => {
    expect(
      isGoogleMapsLink(
        "https://www.google.com/maps/search/?api=1&query=My+Khe+Beach+Da+Nang",
      ),
    ).toBe(true);
    expect(
      isGoogleMapsLink("https://maps.google.com/?q=Marble+Mountains"),
    ).toBe(true);
    expect(isGoogleMapsLink("https://maps.app.goo.gl/abc123")).toBe(true);
    expect(isGoogleMapsLink("https://goo.gl/maps/abc123")).toBe(true);
  });

  it("does not match ordinary links", () => {
    expect(
      isGoogleMapsLink("https://vietnam.travel/place-to-go/da-nang/"),
    ).toBe(false);
    expect(isGoogleMapsLink("/contact")).toBe(false);
    expect(isGoogleMapsLink("https://www.google.com/search?q=danang")).toBe(
      false,
    );
    expect(isGoogleMapsLink(undefined)).toBe(false);
  });
});

describe("MarkdownContent links", () => {
  it("opens Google Maps links in a new tab", () => {
    render(
      <MarkdownContent markdown="[My Khe](https://www.google.com/maps/search/?api=1&query=My+Khe+Beach)" />,
    );

    const link = screen.getByRole("link", { name: "My Khe" });

    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("keeps internal and non-map links in the same tab", () => {
    render(<MarkdownContent markdown="[Contact](/contact)" />);

    const link = screen.getByRole("link", { name: "Contact" });

    expect(link).not.toHaveAttribute("target");
    expect(link).toHaveAttribute("rel", "noreferrer");
  });
});
