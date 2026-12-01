// @vitest-environment node

import { describe, expect, it } from "vitest";

import {
  DA_NANG_BOUNDS,
  diffAdminListing,
  fieldIssues,
  floorPlansInputSchema,
  getPublishProblems,
  listingInputSchema,
  parseListingFormData,
  slugify,
  uniqueSlug,
} from "./validation";

function formData(overrides: Record<string, string> = {}): FormData {
  const values: Record<string, string> = {
    version: "1",
    slug: "",
    kind: "sale",
    listingType: "single",
    propertyType: "house",
    districtId: "hai-chau",
    titleVi: "Nhà đẹp ven biển",
    titleEn: "Beautiful coastal home",
    descriptionVi: "Mô tả",
    descriptionEn: "Description",
    streetVi: "Đường Nguyễn Văn Linh",
    streetEn: "Nguyen Van Linh Street",
    wardVi: "Phước Mỹ",
    wardEn: "Phuoc My",
    lat: "16.0544",
    lng: "108.2022",
    listedAt: "2026-12-01",
    priceVnd: "10000000000",
    areaM2: "120",
    beds: "3",
    baths: "2",
    ...overrides,
  };
  const data = new FormData();

  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }

  return data;
}

function candidate(
  overrides: Partial<Parameters<typeof getPublishProblems>[0]> = {},
): Parameters<typeof getPublishProblems>[0] {
  return {
    slug: "nha-dep-ven-bien",
    listingType: "single",
    titleVi: "Nhà đẹp",
    titleEn: "Nice home",
    descriptionVi: "Mô tả",
    descriptionEn: "Description",
    streetVi: "Đường A",
    streetEn: "Street A",
    wardVi: "Phường B",
    wardEn: "Ward B",
    lat: 16.05,
    lng: 108.2,
    priceVnd: 1_000,
    areaM2: 50,
    images: [{}],
    floorPlans: [],
    ...overrides,
  };
}

describe("slug helpers", () => {
  it("slugs Vietnamese titles without diacritics", () => {
    expect(slugify("Căn hộ cao cấp Đà Nẵng — view biển!")).toBe(
      "can-ho-cao-cap-da-nang-view-bien",
    );
  });

  it("falls back to a stable slug for empty titles", () => {
    expect(slugify("   ")).toBe("listing");
  });

  it("suffixes colliding slugs", () => {
    const taken = new Set(["villa", "villa-2"]);

    expect(uniqueSlug("villa", taken)).toBe("villa-3");
    expect(uniqueSlug("villa-4", taken)).toBe("villa-4");
  });
});

describe("listing form validation", () => {
  it("accepts a complete single listing", () => {
    const parsed = listingInputSchema.safeParse(
      parseListingFormData(formData()),
    );

    expect(parsed.success).toBe(true);

    if (parsed.success) {
      expect(parsed.data.priceVnd).toBe(10_000_000_000);
    }
  });

  it("rejects coordinates outside Da Nang", () => {
    const parsed = listingInputSchema.safeParse(
      parseListingFormData(
        formData({ lat: String(DA_NANG_BOUNDS.maxLat + 1) }),
      ),
    );

    expect(parsed.success).toBe(false);

    if (!parsed.success) {
      expect(fieldIssues(parsed.error).lat).toBe("outOfBounds");
    }
  });

  it("requires price and area for a single home", () => {
    const parsed = listingInputSchema.safeParse(
      parseListingFormData(formData({ priceVnd: "", areaM2: "" })),
    );

    expect(parsed.success).toBe(false);

    if (!parsed.success) {
      expect(fieldIssues(parsed.error).priceVnd).toBe("singleNeedsPrice");
    }
  });

  it("rejects price on a building listing", () => {
    const parsed = listingInputSchema.safeParse(
      parseListingFormData(formData({ listingType: "building" })),
    );

    expect(parsed.success).toBe(false);

    if (!parsed.success) {
      expect(fieldIssues(parsed.error).priceVnd).toBe("buildingHasNoPrice");
    }
  });

  it("validates slug shape", () => {
    const parsed = listingInputSchema.safeParse(
      parseListingFormData(formData({ slug: "Not A Slug" })),
    );

    expect(parsed.success).toBe(false);
  });
});

describe("floor plan validation", () => {
  it("accepts plans and rejects invalid numbers", () => {
    const valid = floorPlansInputSchema.safeParse([
      {
        nameVi: "Căn 2PN",
        nameEn: "2BR unit",
        beds: 2,
        baths: 2,
        areaM2: 75,
        priceVnd: 3_000_000_000,
        available: 4,
      },
    ]);

    expect(valid.success).toBe(true);
    expect(
      floorPlansInputSchema.safeParse([
        {
          nameVi: "Căn",
          nameEn: "Unit",
          beds: 2,
          baths: 2,
          areaM2: -1,
          priceVnd: 3_000_000_000,
          available: 0,
        },
      ]).success,
    ).toBe(false);
  });
});

describe("publish gating", () => {
  it("accepts a complete listing", () => {
    expect(getPublishProblems(candidate())).toEqual([]);
  });

  it("reports every missing requirement", () => {
    const problems = getPublishProblems(
      candidate({
        slug: "Bad Slug",
        titleVi: "",
        titleEn: "",
        descriptionVi: "",
        descriptionEn: "",
        streetVi: "",
        streetEn: "",
        wardVi: "",
        wardEn: "",
        lat: 0,
        priceVnd: null,
        images: [],
      }),
    );

    expect(new Set(problems)).toEqual(
      new Set([
        "slug",
        "title",
        "description",
        "address",
        "coords",
        "price",
        "image",
      ]),
    );
  });

  it("requires at least one floor plan for a building", () => {
    expect(
      getPublishProblems(
        candidate({ listingType: "building", floorPlans: [] }),
      ),
    ).toContain("floorPlan");
  });
});

describe("audit diff", () => {
  type AuditBase = Parameters<typeof diffAdminListing>[0];

  const base: AuditBase = {
    slug: "a",
    kind: "sale",
    listingType: "single",
    propertyType: "house",
    districtId: "hai-chau",
    titleVi: "A",
    titleEn: "A",
    descriptionVi: "",
    descriptionEn: "",
    streetVi: "",
    streetEn: "",
    wardVi: "",
    wardEn: "",
    lat: 16,
    lng: 108,
    listedAt: "2026-12-01",
    featured: false,
    status: "draft",
    publishedAt: null,
    archivedAt: null,
    priceVnd: 1,
    areaM2: 1,
    beds: 1,
    baths: 1,
    unitsAvailable: null,
    websiteUrl: null,
    amenities: [],
    views: [],
  };

  it("records only changed fields", () => {
    const changes = diffAdminListing(base, {
      ...base,
      titleVi: "B",
      status: "published",
    });

    expect(changes).toEqual({
      titleVi: { from: "A", to: "B" },
      status: { from: "draft", to: "published" },
    });
  });

  it("returns an empty object when nothing changed", () => {
    expect(diffAdminListing(base, { ...base })).toEqual({});
  });
});
