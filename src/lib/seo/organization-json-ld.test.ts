import { describe, expect, it } from "vitest";

import { buildOrganizationStructuredData } from "./organization-json-ld";
import { absoluteUrl } from "./site";

const OPTIONS = {
  name: "YOW Realty",
  description: "Da Nang real estate.",
  phone: "+84 236 000 0000",
  email: "hello@yowrealty.vn",
  address: "Da Nang, Vietnam",
};

describe("buildOrganizationStructuredData", () => {
  it("emits a RealEstateAgent for the localized home URL", () => {
    const data = buildOrganizationStructuredData("vi", OPTIONS);

    expect(data["@type"]).toBe("RealEstateAgent");
    expect(data.url).toBe(absoluteUrl("/vi"));
    expect(data.telephone).toBe("+842360000000");
    expect(data.areaServed).toEqual({ "@type": "City", name: "Đà Nẵng" });
    expect(data.address).toMatchObject({
      "@type": "PostalAddress",
      addressCountry: "VN",
    });
  });
});
