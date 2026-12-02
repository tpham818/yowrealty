import { describe, expect, it } from "vitest";

import { DEFAULT_OG_IMAGE, buildMetadata } from "./metadata";

describe("buildMetadata", () => {
  it("builds canonical, hreflang and default social cards", () => {
    const metadata = buildMetadata({
      locale: "en",
      title: "Homes for sale in Da Nang",
      description: "Browse homes for sale.",
      path: "/buy",
    });

    expect(metadata.title).toBe("Homes for sale in Da Nang");
    expect(metadata.description).toBe("Browse homes for sale.");
    expect(metadata.alternates).toMatchObject({
      canonical: "/en/buy",
      languages: {
        vi: "/vi/buy",
        en: "/en/buy",
        "x-default": "/vi/buy",
      },
    });
    expect(metadata.openGraph?.images).toEqual([
      {
        url: DEFAULT_OG_IMAGE.path,
        alt: "YOW Realty — Da Nang real estate",
        width: DEFAULT_OG_IMAGE.width,
        height: DEFAULT_OG_IMAGE.height,
      },
    ]);
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      images: [DEFAULT_OG_IMAGE.path],
    });
  });

  it("supports a bare brand title and a custom image", () => {
    const metadata = buildMetadata({
      locale: "vi",
      title: "YOW Realty — Bất động sản Đà Nẵng",
      description: "Mua và thuê nhà.",
      path: "/",
      absoluteTitle: true,
      image: { url: "https://cdn.example.com/cover.jpg", alt: "Cover" },
    });

    expect(metadata.title).toEqual({
      absolute: "YOW Realty — Bất động sản Đà Nẵng",
    });
    expect(metadata.alternates?.canonical).toBe("/vi");
    expect(metadata.openGraph?.images).toEqual([
      { url: "https://cdn.example.com/cover.jpg", alt: "Cover" },
    ]);
  });
});
