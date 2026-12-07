import { describe, expect, it } from "vitest";

import {
  buildListingTitles,
  inferAmenities,
  inferPropertyType,
  inferViews,
} from "./attributes";

describe("attributes", () => {
  it("infers property types", () => {
    expect(inferPropertyType("Cho thuê căn hộ 2PN")).toBe("apartment");
    expect(inferPropertyType("Bán biệt thự view biển")).toBe("villa");
    expect(inferPropertyType("Nhà phố mặt tiền")).toBe("townhouse");
    expect(inferPropertyType("Cần bán đất Hòa Xuân")).toBe("land");
    expect(inferPropertyType("Nhà nguyên căn 3PN")).toBe("house");
  });

  it("infers amenities and views", () => {
    expect(
      inferAmenities("Full nội thất, có hồ bơi, gym, thang máy, bãi xe"),
    ).toEqual(
      expect.arrayContaining(["furnished", "pool", "gym", "elevator", "parking"]),
    );
    expect(inferViews("View biển, gần biển, mặt tiền")).toEqual(
      expect.arrayContaining(["sea", "walk_to_beach", "main_street"]),
    );
  });

  it("builds bilingual titles", () => {
    const titles = buildListingTitles({
      kind: "rent",
      propertyType: "apartment",
      beds: 2,
      street: "Nguyễn Văn Linh",
      ward: "Hòa Cường Bắc",
      districtId: "hai-chau",
    });

    expect(titles.vi).toContain("Cho thuê");
    expect(titles.vi).toContain("2PN");
    expect(titles.vi).toContain("Nguyễn Văn Linh");
    expect(titles.en).toContain("2-bedroom");
    expect(titles.en).toContain("for rent");
  });
});
