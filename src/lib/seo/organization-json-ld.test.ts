import { describe, expect, it } from "vitest";

import { buildOrganizationStructuredData } from "./organization-json-ld";
import { absoluteUrl } from "./site";

const OPTIONS = {
  name: "YOW Realty",
  description: "Da Nang real estate.",
  phone: "+84 903 129 374",
  email: "info@yowrealty.com",
  address: "34 Phan Huy Thực, Sơn Trà, Đà Nẵng 550000, Việt Nam",
};

describe("buildOrganizationStructuredData", () => {
  it("emits a RealEstateAgent for the localized home URL", () => {
    const data = buildOrganizationStructuredData("vi", OPTIONS);

    expect(data["@type"]).toBe("RealEstateAgent");
    expect(data.url).toBe(absoluteUrl("/vi"));
    expect(data.telephone).toBe("+84903129374");
    expect(data.areaServed).toEqual({ "@type": "City", name: "Đà Nẵng" });
    expect(data.address).toMatchObject({
      "@type": "PostalAddress",
      streetAddress: OPTIONS.address,
      addressLocality: "Đà Nẵng",
      addressRegion: "Đà Nẵng",
      addressCountry: "VN",
    });
  });
});
