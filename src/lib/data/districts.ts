import type { District } from "@/types/listing";

/**
 * Da Nang districts used by the listings. Coordinates are representative
 * points for map centering, not boundaries.
 */
export const DISTRICTS: District[] = [
  {
    id: "hai-chau",
    name: { vi: "Hải Châu", en: "Hai Chau" },
    coords: { lat: 16.0472, lng: 108.2199 },
  },
  {
    id: "son-tra",
    name: { vi: "Sơn Trà", en: "Son Tra" },
    coords: { lat: 16.089, lng: 108.245 },
  },
  {
    id: "ngu-hanh-son",
    name: { vi: "Ngũ Hành Sơn", en: "Ngu Hanh Son" },
    coords: { lat: 16.0035, lng: 108.2632 },
  },
  {
    id: "thanh-khe",
    name: { vi: "Thanh Khê", en: "Thanh Khe" },
    coords: { lat: 16.0678, lng: 108.192 },
  },
  {
    id: "lien-chieu",
    name: { vi: "Liên Chiểu", en: "Lien Chieu" },
    coords: { lat: 16.0728, lng: 108.155 },
  },
  {
    id: "cam-le",
    name: { vi: "Cẩm Lệ", en: "Cam Le" },
    coords: { lat: 16.0116, lng: 108.2036 },
  },
  {
    id: "hoa-vang",
    name: { vi: "Hòa Vang", en: "Hoa Vang" },
    coords: { lat: 15.998, lng: 108.12 },
  },
];

const DISTRICT_BY_ID = new Map(
  DISTRICTS.map((district) => [district.id, district]),
);

export function getDistrict(id: District["id"]): District | undefined {
  return DISTRICT_BY_ID.get(id);
}
