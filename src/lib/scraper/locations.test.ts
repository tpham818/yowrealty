import { describe, expect, it } from "vitest";

import {
  extractStreetLine,
  findDistrict,
  findDistrictWard,
  findWard,
} from "./locations";

describe("locations", () => {
  it("finds Da Nang districts", () => {
    expect(findDistrict("Cho thuê nhà khu Sơn Trà")).toBe("son-tra");
    expect(findDistrict("Q. Hải Châu, gần chợ")).toBe("hai-chau");
    expect(findDistrict("Hoi An")).toBeNull();
  });

  it("finds wards and their district", () => {
    expect(findWard("P. Hòa Cường Bắc")).toMatchObject({
      districtId: "hai-chau",
      ward: "Hòa Cường Bắc",
    });
    expect(findDistrictWard("P. Mỹ An, Ngũ Hành Sơn")).toMatchObject({
      districtId: "ngu-hanh-son",
      ward: "Mỹ An",
    });
  });

  it("extracts a street line", () => {
    expect(
      extractStreetLine(
        "Cho thuê căn hộ tại đường Nguyễn Văn Linh, 15tr/tháng",
      ),
    ).toBe("Nguyễn Văn Linh");
    expect(
      extractStreetLine("Đ/c: 123 Nguyễn Văn Linh, Q. Hải Châu"),
    ).toBe("123 Nguyễn Văn Linh");
    expect(extractStreetLine("Đường 30/4, Sơn Trà")).toBe("30/4");
    expect(extractStreetLine("Căn hộ 2PN, 15tr")).toBeNull();
  });
});
