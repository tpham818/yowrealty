import { describe, expect, it } from "vitest";

import { classifyPost } from "./classify";

describe("classifyPost", () => {
  it("classifies a Vietnamese rental offer", () => {
    const result = classifyPost(
      "Cho thuê căn hộ 2PN 50m2 Nguyễn Văn Linh, 15tr/tháng. LH 0905 123 456",
      { defaultKind: "rent", imageCount: 4 },
    );
    expect(result.class).toBe("offer");
    expect(result.listingKind).toBe("rent");
    expect(result.confidence).toBeGreaterThan(0.6);
  });

  it("classifies a sale offer", () => {
    const result = classifyPost("Bán nhà mặt tiền đường 30/4, 4ty5x, sổ đỏ");
    expect(result.class).toBe("offer");
    expect(result.listingKind).toBe("sale");
  });

  it("classifies wanted posts", () => {
    const result = classifyPost(
      "Cần thuê nhà nguyên căn 3PN khu Sơn Trà, ngân sách 20tr",
    );
    expect(result.class).toBe("wanted");
  });

  it("treats 'cần tìm khách thuê' as an offer", () => {
    const result = classifyPost(
      "Cần tìm khách thuê căn hộ 2PN 50m2, 15tr/tháng",
      { defaultKind: "rent" },
    );
    expect(result.class).toBe("offer");
  });

  it("classifies spam", () => {
    const result = classifyPost(
      "Dịch vụ vệ sinh nhà cửa, giá rẻ, LH 0905 123 456",
    );
    expect(result.class).toBe("spam");
  });

  it("classifies English rental offers", () => {
    const result = classifyPost(
      "2BR apartment for rent in An Thuong, fully furnished, $800/month",
      { defaultKind: "rent" },
    );
    expect(result.class).toBe("offer");
    expect(result.listingKind).toBe("rent");
  });

  it("leaves bare property descriptions unknown", () => {
    expect(classifyPost("Nhà 2PN").class).toBe("unknown");
  });
});
