import type { District, DistrictId } from "@/types/listing";

/**
 * Da Nang districts and their static wards.
 *
 * District and ward names are Vietnamese proper nouns: they are shown
 * unchanged on both the Vietnamese and English sites, and the dashboard picks
 * wards from these lists instead of free text. Coordinates are representative
 * points for map centering, not boundaries.
 */
export const DISTRICTS: District[] = [
  {
    id: "hai-chau",
    name: "Hải Châu",
    coords: { lat: 16.0472, lng: 108.2199 },
    wards: [
      "Bình Hiên",
      "Bình Thuận",
      "Hải Châu 1",
      "Hải Châu 2",
      "Hòa Cường Bắc",
      "Hòa Cường Nam",
      "Hòa Thuận Đông",
      "Hòa Thuận Tây",
      "Nam Dương",
      "Phước Ninh",
      "Thạch Thang",
      "Thanh Bình",
      "Thuận Phước",
    ],
  },
  {
    id: "son-tra",
    name: "Sơn Trà",
    coords: { lat: 16.089, lng: 108.245 },
    wards: [
      "An Hải Bắc",
      "An Hải Đông",
      "An Hải Tây",
      "Mân Thái",
      "Nại Hiên Đông",
      "Phước Mỹ",
      "Thọ Quang",
    ],
  },
  {
    id: "ngu-hanh-son",
    name: "Ngũ Hành Sơn",
    coords: { lat: 16.0035, lng: 108.2632 },
    wards: ["Hòa Hải", "Hòa Quý", "Khuê Mỹ", "Mỹ An"],
  },
  {
    id: "thanh-khe",
    name: "Thanh Khê",
    coords: { lat: 16.0678, lng: 108.192 },
    wards: [
      "An Khê",
      "Chính Gián",
      "Hòa Khê",
      "Tam Thuận",
      "Tân Chính",
      "Thanh Khê Đông",
      "Thanh Khê Tây",
      "Thạc Gián",
      "Vĩnh Trung",
      "Xuân Hà",
    ],
  },
  {
    id: "lien-chieu",
    name: "Liên Chiểu",
    coords: { lat: 16.0728, lng: 108.155 },
    wards: [
      "Hòa Hiệp Bắc",
      "Hòa Hiệp Nam",
      "Hòa Khánh Bắc",
      "Hòa Khánh Nam",
      "Hòa Minh",
    ],
  },
  {
    id: "cam-le",
    name: "Cẩm Lệ",
    coords: { lat: 16.0116, lng: 108.2036 },
    wards: [
      "Hòa An",
      "Hòa Phát",
      "Hòa Thọ Đông",
      "Hòa Thọ Tây",
      "Hòa Xuân",
      "Khuê Trung",
    ],
  },
  {
    id: "hoa-vang",
    name: "Hòa Vang",
    coords: { lat: 15.998, lng: 108.12 },
    wards: [
      "Hòa Bắc",
      "Hòa Châu",
      "Hòa Khương",
      "Hòa Liên",
      "Hòa Nhơn",
      "Hòa Ninh",
      "Hòa Phong",
      "Hòa Phú",
      "Hòa Phước",
      "Hòa Sơn",
      "Hòa Tiến",
    ],
  },
];

const DISTRICT_BY_ID = new Map(
  DISTRICTS.map((district) => [district.id, district]),
);

export function getDistrict(id: DistrictId): District | undefined {
  return DISTRICT_BY_ID.get(id);
}

export function getWards(id: DistrictId): readonly string[] {
  return getDistrict(id)?.wards ?? [];
}

export function isKnownWard(id: DistrictId, ward: string): boolean {
  return getWards(id).includes(ward);
}
