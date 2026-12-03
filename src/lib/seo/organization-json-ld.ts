import type { Locale } from "@/i18n/routing";

import { defaultOgImageUrl } from "./metadata";
import { SITE_URL, absoluteUrl } from "./site";

export interface OrganizationStructuredDataOptions {
  name: string;
  description: string;
  phone: string;
  email: string;
  address: string;
}

/**
 * Home-page organization schema. `RealEstateAgent` is an Organization subtype,
 * so it covers both the business and its local real-estate role. No `WebSite`
 * SearchAction is emitted at launch; the sitelinks search box is deprecated.
 */
export function buildOrganizationStructuredData(
  locale: Locale,
  {
    name,
    description,
    phone,
    email,
    address,
  }: OrganizationStructuredDataOptions,
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "RealEstateAgent",
    "@id": `${SITE_URL}/#organization`,
    name,
    url: absoluteUrl(`/${locale}`),
    description,
    telephone: phone.replace(/\s/g, ""),
    email,
    image: defaultOgImageUrl(),
    logo: absoluteUrl("/brand/logo.svg"),
    priceRange: "$$",
    areaServed: {
      "@type": "City",
      name: locale === "vi" ? "Đà Nẵng" : "Da Nang",
    },
    address: {
      "@type": "PostalAddress",
      streetAddress: address,
      addressLocality: locale === "vi" ? "Đà Nẵng" : "Da Nang",
      addressRegion: locale === "vi" ? "Đà Nẵng" : "Da Nang",
      addressCountry: "VN",
    },
  };
}
