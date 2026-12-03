// @vitest-environment node

import { describe, expect, it } from "vitest";

import {
  DA_NANG_BOUNDS,
  diffAdminListing,
  fieldIssues,
  getPublishProblems,
  listingInputSchema,
  parseListingFormData,
  slugify,
  uniqueSlug,
  unitsInputSchema,
  GENERATED_SLUG_MAX,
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
    street: "Đường Nguyễn Văn Linh",
    ward: "Hải Châu 1",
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
    street: "Đường A",
    ward: "Phước Mỹ",
    lat: 16.05,
    lng: 108.2,
    priceVnd: 1_000,
    areaM2: 50,
    images: [{}],
    units: [],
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

  it("caps generated slugs at the shorter limit", () => {
    const slug = slugify(
      "Căn hộ cao cấp view biển Đà Nẵng với ban công rộng và nội thất đầy đủ",
    );

    expect(slug.length).toBeLessThanOrEqual(GENERATED_SLUG_MAX);
    expect(slug.endsWith("-")).toBe(false);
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

  it("rejects a ward that does not belong to the district", () => {
    const parsed = listingInputSchema.safeParse(
      parseListingFormData(
        formData({ districtId: "hai-chau", ward: "Phước Mỹ" }),
      ),
    );

    expect(parsed.success).toBe(false);

    if (!parsed.success) {
      expect(fieldIssues(parsed.error).ward).toBe("invalidChoice");
    }
  });

  it("validates slug shape", () => {
    const parsed = listingInputSchema.safeParse(
      parseListingFormData(formData({ slug: "Not A Slug" })),
    );

    expect(parsed.success).toBe(false);
  });
});

describe("unit validation", () => {
  it("accepts units and rejects invalid numbers", () => {
    const valid = unitsInputSchema.safeParse([
      {
        name: "A-1203",
        floor: 12,
        descriptionVi: "",
        descriptionEn: "",
        beds: 2,
        baths: 2,
        areaM2: 75,
        priceVnd: 3_000_000_000,
        status: "available",
        ownerType: "developer",
        views: [],
        features: [],
      },
    ]);

    expect(valid.success).toBe(true);
    expect(
      unitsInputSchema.safeParse([
        {
          name: "Unit 1",
          floor: 1,
          descriptionVi: "",
          descriptionEn: "",
          beds: 2,
          baths: 2,
          areaM2: -1,
          priceVnd: 3_000_000_000,
          status: "available",
          ownerType: "developer",
          views: [],
          features: [],
        },
      ]).success,
    ).toBe(false);
  });

  it("requires a positive area", () => {
    const parsed = unitsInputSchema.safeParse([
      {
        name: "Unit 1",
        floor: 1,
        descriptionVi: "",
        descriptionEn: "",
        beds: 1,
        baths: 1,
        areaM2: 0,
        priceVnd: 2_000_000_000,
        status: "available",
        ownerType: "developer",
        views: [],
        features: [],
      },
    ]);

    expect(parsed.success).toBe(false);

    if (!parsed.success) {
      expect(parsed.error.issues[0]?.path).toEqual([0, "areaM2"]);
      expect(parsed.error.issues[0]?.message).toBe("mustBePositive");
    }
  });

  it("requires a unit name and floor", () => {
    const parsed = unitsInputSchema.safeParse([
      {
        name: " ",
        floor: null,
        descriptionVi: "",
        descriptionEn: "",
        beds: 1,
        baths: 1,
        areaM2: 45,
        priceVnd: 2_000_000_000,
        status: "available",
        ownerType: "developer",
        views: [],
        features: [],
      },
    ]);

    expect(parsed.success).toBe(false);

    if (!parsed.success) {
      expect(parsed.error.issues.map((issue) => issue.path[1])).toEqual([
        "name",
        "floor",
      ]);
    }
  });

  it("rejects unknown status and owner values", () => {
    const parsed = unitsInputSchema.safeParse([
      {
        name: "Unit 1",
        floor: 1,
        descriptionVi: "",
        descriptionEn: "",
        beds: 1,
        baths: 1,
        areaM2: 45,
        priceVnd: 2_000_000_000,
        status: "pending",
        ownerType: "bank",
      },
    ]);

    expect(parsed.success).toBe(false);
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
        street: "",
        ward: "",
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

  it("requires at least one unit for a building", () => {
    expect(
      getPublishProblems(candidate({ listingType: "building", units: [] })),
    ).toContain("unit");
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
    street: "",
    ward: "",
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
