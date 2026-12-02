import type { Metadata } from "next";

import type { Locale } from "@/i18n/routing";

import { SITE_URL, absoluteUrl } from "./site";

/** Shared 1200×630 social card in `public/`; dynamic OG images can land later. */
export const DEFAULT_OG_IMAGE = {
  path: "/brand/og-default.png",
  width: 1200,
  height: 630,
} as const;

export const SITE_NAME = "YOW Realty";

export interface MetadataImage {
  url: string;
  alt: string;
  width?: number;
  height?: number;
}

export interface BuildMetadataOptions {
  locale: Locale;
  title: string;
  description: string;
  /** Locale-independent route, e.g. `/buy` or `/homes/my-slug`. */
  path: string;
  /** Override the static social card (detail pages use their cover photo). */
  image?: MetadataImage;
  /** Render the title without the `| YOW Realty` template. */
  absoluteTitle?: boolean;
  robots?: Metadata["robots"];
}

const DEFAULT_IMAGE_ALT: Record<Locale, string> = {
  vi: "YOW Realty — Bất động sản Đà Nẵng",
  en: "YOW Realty — Da Nang real estate",
};

function localePath(locale: Locale, path: string): string {
  const normalized = path === "/" ? "" : path;

  return `/${locale}${normalized}`;
}

/**
 * Localized page metadata: canonical, `vi`/`en`/`x-default` hreflang, Open
 * Graph and Twitter cards. `metadataBase` is set once in the locale layout, so
 * route paths here stay relative and work on previews and production alike.
 */
export function buildMetadata({
  locale,
  title,
  description,
  path,
  image,
  absoluteTitle = false,
  robots,
}: BuildMetadataOptions): Metadata {
  const canonical = localePath(locale, path);
  const languages = {
    vi: localePath("vi", path),
    en: localePath("en", path),
    "x-default": localePath("vi", path),
  };
  const socialImage: MetadataImage =
    image ??
    ({
      url: DEFAULT_OG_IMAGE.path,
      alt: DEFAULT_IMAGE_ALT[locale],
      width: DEFAULT_OG_IMAGE.width,
      height: DEFAULT_OG_IMAGE.height,
    } satisfies MetadataImage);

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    robots,
    alternates: {
      canonical,
      languages,
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      url: canonical,
      locale: locale === "vi" ? "vi_VN" : "en_US",
      alternateLocale: locale === "vi" ? ["en_US"] : ["vi_VN"],
      images: [
        socialImage.width !== undefined && socialImage.height !== undefined
          ? {
              url: socialImage.url,
              alt: socialImage.alt,
              width: socialImage.width,
              height: socialImage.height,
            }
          : { url: socialImage.url, alt: socialImage.alt },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [socialImage.url],
    },
  };
}

/** Absolute social-card URL for structured data and one-off consumers. */
export function defaultOgImageUrl(): string {
  return absoluteUrl(DEFAULT_OG_IMAGE.path);
}

/** Root metadata base; exported for the locale layout. */
export const metadataBase = new URL(SITE_URL);
