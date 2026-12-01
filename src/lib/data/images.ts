import type { ListingImage } from "@/types/listing";

/**
 * Single source of listing photos. Every URL is an HTTPS Unsplash image at
 * 1200px wide; the card/detail components handle the 4:3 or 16:9 crop.
 *
 * Listings reference pool entries through `listingImages(...)`, so the pool is
 * a single place to swap in real R2 media when the upload job lands (YOW-0015).
 */

function unsplash(id: string): string {
  return `https://images.unsplash.com/${id}?w=1200&q=80&auto=format`;
}

export const IMAGES = {
  // Interiors
  livingRoomBright: {
    url: unsplash("photo-1600585154340-be6161a56a0c"),
    alt: {
      vi: "Phòng khách sáng sủa với cửa kính lớn",
      en: "Bright living room with large windows",
    },
  },
  livingRoomModern: {
    url: unsplash("photo-1600607687939-ce8a6c25118c"),
    alt: {
      vi: "Phòng khách hiện đại với sofa và bàn trà",
      en: "Modern living room with a sofa and coffee table",
    },
  },
  livingRoomWarm: {
    url: unsplash("photo-1600566753086-00f18fb6b3ea"),
    alt: {
      vi: "Phòng khách ấm cúng với nội thất gỗ",
      en: "Warm living room with wooden furniture",
    },
  },
  livingRoomMinimal: {
    url: unsplash("photo-1600210492486-724fe5c67fb0"),
    alt: {
      vi: "Phòng khách tối giản với ghế thư giãn",
      en: "Minimal living room with a lounge chair",
    },
  },
  livingRoomCozy: {
    url: unsplash("photo-1502672260266-1c1ef2d93688"),
    alt: {
      vi: "Phòng khách nhỏ gọn, trang trí tinh tế",
      en: "Compact living room with tasteful decor",
    },
  },
  kitchenModern: {
    url: unsplash("photo-1556912173-3bb406ef7e77"),
    alt: {
      vi: "Bếp hiện đại với đảo bếp và tủ âm tường",
      en: "Modern kitchen with an island and built-in cabinets",
    },
  },
  kitchenWhite: {
    url: unsplash("photo-1484154218962-a197022b5858"),
    alt: {
      vi: "Bếp trắng sáng với quầy bar",
      en: "Bright white kitchen with a breakfast bar",
    },
  },
  bedroomMaster: {
    url: unsplash("photo-1616594039964-ae9021a400a0"),
    alt: {
      vi: "Phòng ngủ chính với giường lớn và cửa sổ",
      en: "Master bedroom with a large bed and window",
    },
  },
  bedroomBright: {
    url: unsplash("photo-1616486338812-3dadae4b4ace"),
    alt: {
      vi: "Phòng ngủ sáng với nội thất tông trung tính",
      en: "Bright bedroom with neutral furnishings",
    },
  },
  bathroomSpa: {
    url: unsplash("photo-1584622650111-993a426fbf0a"),
    alt: {
      vi: "Phòng tắm phong cách spa với bồn và gương",
      en: "Spa-style bathroom with a tub and mirror",
    },
  },

  // Exteriors
  houseGarden: {
    url: unsplash("photo-1564013799919-ab600027ffc6"),
    alt: {
      vi: "Nhà phố có sân vườn phía trước",
      en: "House with a front garden",
    },
  },
  houseWhite: {
    url: unsplash("photo-1570129477492-45c003edd2be"),
    alt: {
      vi: "Nhà mái ngói sơn trắng giữa cây xanh",
      en: "White house with a tiled roof among trees",
    },
  },
  houseModern: {
    url: unsplash("photo-1600585152220-90363fe7e115"),
    alt: {
      vi: "Nhà hiện đại với cửa kính và sân rộng",
      en: "Modern house with glass doors and a wide yard",
    },
  },
  houseTropical: {
    url: unsplash("photo-1613977257363-707ba9348227"),
    alt: {
      vi: "Nhà nghỉ dưỡng nhiệt đới với hồ bơi",
      en: "Tropical resort-style home with a pool",
    },
  },
  villaPool: {
    url: unsplash("photo-1613490493576-7fde63acd811"),
    alt: {
      vi: "Biệt thự có hồ bơi và sân hiên rộng",
      en: "Villa with a pool and spacious terrace",
    },
  },
  villaFacade: {
    url: unsplash("photo-1600047509807-ba8f99d2cdde"),
    alt: {
      vi: "Mặt tiền biệt thự hiện đại",
      en: "Facade of a modern villa",
    },
  },
  villaGarden: {
    url: unsplash("photo-1523217582562-09d0def993a6"),
    alt: {
      vi: "Biệt thự với khu vườn xanh mát",
      en: "Villa surrounded by a green garden",
    },
  },
  townhouseStreet: {
    url: unsplash("photo-1449844908441-8829872d2607"),
    alt: {
      vi: "Dãy nhà phố mặt tiền đường",
      en: "Row of townhouses along a street",
    },
  },
  apartmentTower: {
    url: unsplash("photo-1545324418-cc1a3fa10c00"),
    alt: {
      vi: "Tòa căn hộ cao tầng nhìn từ bên ngoài",
      en: "High-rise apartment building seen from outside",
    },
  },
  apartmentTowerCity: {
    url: unsplash("photo-1460317442991-0ec209397118"),
    alt: {
      vi: "Chung cư cao tầng giữa khu đô thị",
      en: "High-rise apartment blocks in a city district",
    },
  },

  // Pools
  poolResort: {
    url: unsplash("photo-1572331165267-854da2b10ccc"),
    alt: {
      vi: "Hồ bơi resort với ghế nằm bên cạnh",
      en: "Resort pool with sun loungers",
    },
  },
  poolInfinity: {
    url: unsplash("photo-1540541338287-41700207dee6"),
    alt: {
      vi: "Hồ bơi vô cực nhìn ra biển",
      en: "Infinity pool overlooking the sea",
    },
  },
  poolGarden: {
    url: unsplash("photo-1571896349842-33c89424de2d"),
    alt: {
      vi: "Hồ bơi trong khuôn viên cây xanh",
      en: "Pool set in a landscaped garden",
    },
  },
  poolDeck: {
    url: unsplash("photo-1582719478250-c89cae4dc85b"),
    alt: {
      vi: "Hồ bơi với sàn gỗ và ô che nắng",
      en: "Pool with a wooden deck and sunshades",
    },
  },
  poolVilla: {
    url: unsplash("photo-1605276374104-dee2a0ed3cd6"),
    alt: {
      vi: "Hồ bơi riêng của biệt thự",
      en: "Private villa pool",
    },
  },

  // Land and coast
  beachDaNang: {
    url: unsplash("photo-1507525428034-b723cf961d3e"),
    alt: {
      vi: "Bãi biển Đà Nẵng với cát trắng và sóng nhẹ",
      en: "Da Nang beach with white sand and gentle waves",
    },
  },
  beachPalm: {
    url: unsplash("photo-1519046904884-53103b34b206"),
    alt: {
      vi: "Bờ biển nhiệt đới với hàng dừa",
      en: "Tropical shoreline lined with palm trees",
    },
  },
  coastAerial: {
    url: unsplash("photo-1471922694854-ff1b63b20054"),
    alt: {
      vi: "Toàn cảnh đường bờ biển nhìn từ trên cao",
      en: "Aerial view of the coastline",
    },
  },
  landPlot: {
    url: unsplash("photo-1500382017468-9049fed747ef"),
    alt: {
      vi: "Lô đất trống với đồng cỏ xung quanh",
      en: "Empty land plot surrounded by grassland",
    },
  },
  landGreen: {
    url: unsplash("photo-1464226184884-fa280b87c399"),
    alt: {
      vi: "Khu đất xanh gần vùng ngoại ô",
      en: "Green land plot near the outskirts",
    },
  },
} as const satisfies Record<string, ListingImage>;

export type ImageKey = keyof typeof IMAGES;

/**
 * Media metadata stored alongside each listing image.
 *
 * Every pool URL requests a 1200px-wide derivative. The blur value is a flat
 * neutral placeholder rather than a per-photo LQIP: the UI renders fixed-aspect
 * frames, so it only needs to avoid a white flash before the photo paints.
 */
export const IMAGE_MEDIA = {
  width: 1200,
  height: 800,
  blurDataUrl:
    "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNiIgaGVpZ2h0PSIxMC40NzYiPjxyZWN0IHdpZHRoPSIxNiIgaGVpZ2h0PSIxMC40NzYiIGZpbGw9IiNlNWU1ZTUiLz48L3N2Zz4=",
} as const;

/** Resolve pool keys into the `images` array stored on a listing. */
export function listingImages(...keys: ImageKey[]): ListingImage[] {
  return keys.map((key) => IMAGES[key]);
}
