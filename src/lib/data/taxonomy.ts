import type {
  Amenity,
  ListingKind,
  LocalizedText,
  PropertyType,
  UnitFeature,
  ViewId,
} from "@/types/listing";

/**
 * Localized labels for structured listing values.
 *
 * Search derives its keyword vocabulary from these labels, and the UI renders
 * chips/checkboxes from the same maps, so a new enum member fails typecheck
 * everywhere it must be handled.
 */

export const KIND_LABELS: Record<ListingKind, LocalizedText> = {
  sale: { vi: "Đang bán", en: "For sale" },
  rent: { vi: "Cho thuê", en: "For rent" },
};

export const PROPERTY_TYPE_LABELS: Record<PropertyType, LocalizedText> = {
  house: { vi: "Nhà riêng", en: "House" },
  townhouse: { vi: "Nhà phố", en: "Townhouse" },
  villa: { vi: "Biệt thự", en: "Villa" },
  apartment: { vi: "Căn hộ", en: "Apartment" },
  shophouse: { vi: "Shophouse", en: "Shophouse" },
  land: { vi: "Đất nền", en: "Land" },
};

export const AMENITY_LABELS: Record<Amenity, LocalizedText> = {
  // Wellness & leisure
  pool: { vi: "Hồ bơi", en: "Pool" },
  gym: { vi: "Gym", en: "Gym" },
  yoga_studio: { vi: "Phòng yoga", en: "Yoga studio" },
  spa: { vi: "Spa", en: "Spa" },
  sauna: { vi: "Phòng xông hơi", en: "Sauna" },
  jacuzzi: { vi: "Bể sục", en: "Jacuzzi" },
  // Outdoor & family
  garden: { vi: "Sân vườn", en: "Garden" },
  park: { vi: "Công viên nội khu", en: "Park" },
  playground: { vi: "Khu vui chơi trẻ em", en: "Playground" },
  kids_club: { vi: "Câu lạc bộ trẻ em", en: "Kids club" },
  bbq_area: { vi: "Khu BBQ", en: "BBQ area" },
  rooftop_terrace: { vi: "Sân thượng", en: "Rooftop terrace" },
  outdoor_area: { vi: "Khu vực ngoài trời", en: "Outdoor area" },
  tennis_court: { vi: "Sân tennis", en: "Tennis court" },
  sports_court: { vi: "Sân thể thao", en: "Sports court" },
  jogging_track: { vi: "Đường chạy bộ", en: "Jogging track" },
  // Community & work
  clubhouse: { vi: "Nhà sinh hoạt cộng đồng", en: "Clubhouse" },
  coworking_space: {
    vi: "Không gian làm việc chung",
    en: "Coworking space",
  },
  library: { vi: "Thư viện", en: "Library" },
  cinema: { vi: "Rạp chiếu phim", en: "Cinema" },
  // Convenience
  mini_mart: { vi: "Siêu thị mini", en: "Mini mart" },
  supermarket: { vi: "Siêu thị", en: "Supermarket" },
  restaurant_cafe: {
    vi: "Nhà hàng & quán cà phê",
    en: "Restaurant & café",
  },
  pharmacy: { vi: "Nhà thuốc", en: "Pharmacy" },
  clinic: { vi: "Phòng khám", en: "Clinic" },
  // Parking & transport
  parking: { vi: "Chỗ đậu xe ô tô", en: "Car parking" },
  motorbike_parking: {
    vi: "Bãi đậu xe máy",
    en: "Motorbike parking",
  },
  ev_charging: { vi: "Trạm sạc xe điện", en: "EV charging" },
  shuttle_bus: { vi: "Xe đưa đón", en: "Shuttle bus" },
  // Safety & operations
  elevator: { vi: "Thang máy", en: "Elevator" },
  reception: { vi: "Lễ tân", en: "Reception" },
  concierge: { vi: "Concierge", en: "Concierge" },
  security: { vi: "An ninh 24/7", en: "24/7 security" },
  cctv: { vi: "Camera an ninh", en: "CCTV" },
  access_control: { vi: "Kiểm soát ra vào", en: "Access control" },
  backup_generator: {
    vi: "Máy phát điện dự phòng",
    en: "Backup generator",
  },
  fire_protection: { vi: "Hệ thống PCCC", en: "Fire protection" },
  wheelchair_access: {
    vi: "Lối đi xe lăn",
    en: "Wheelchair access",
  },
  // In-unit
  furnished: { vi: "Nội thất đầy đủ", en: "Fully furnished" },
  partially_furnished: {
    vi: "Nội thất một phần",
    en: "Partially furnished",
  },
  air_conditioning: { vi: "Điều hòa", en: "Air conditioning" },
  kitchen: { vi: "Nhà bếp", en: "Kitchen" },
  refrigerator: { vi: "Tủ lạnh", en: "Refrigerator" },
  microwave_oven: {
    vi: "Lò vi sóng & lò nướng",
    en: "Microwave & oven",
  },
  dishwasher: { vi: "Máy rửa bát", en: "Dishwasher" },
  washer_dryer: { vi: "Máy giặt & máy sấy", en: "Washer & dryer" },
  tv_cable: { vi: "TV & truyền hình cáp", en: "TV & cable" },
  wifi: { vi: "Wi-Fi", en: "Wi-Fi" },
  balcony: { vi: "Ban công", en: "Balcony" },
  private_terrace: { vi: "Sân thượng riêng", en: "Private terrace" },
  private_garden: { vi: "Sân vườn riêng", en: "Private garden" },
  private_pool: { vi: "Hồ bơi riêng", en: "Private pool" },
  bathtub: { vi: "Bồn tắm", en: "Bathtub" },
  walk_in_closet: {
    vi: "Tủ quần áo âm tường",
    en: "Walk-in closet",
  },
  storage: { vi: "Phòng kho", en: "Storage" },
  maid_room: { vi: "Phòng giúp việc", en: "Maid's room" },
  private_entrance: { vi: "Lối vào riêng", en: "Private entrance" },
  high_ceilings: { vi: "Trần cao", en: "High ceilings" },
  smart_home: { vi: "Nhà thông minh", en: "Smart home" },
  // Services & management
  housekeeping: { vi: "Dọn phòng", en: "Housekeeping" },
  cleaning_included: {
    vi: "Dịch vụ vệ sinh",
    en: "Cleaning included",
  },
  laundry_service: { vi: "Dịch vụ giặt là", en: "Laundry service" },
  room_service: { vi: "Dịch vụ phòng", en: "Room service" },
  maintenance: { vi: "Bảo trì", en: "Maintenance" },
  property_management: {
    vi: "Quản lý bất động sản",
    en: "Property management",
  },
  utilities_included: {
    vi: "Điện nước included",
    en: "Utilities included",
  },
  management_fee_included: {
    vi: "Phí quản lý included",
    en: "Management fee included",
  },
  parking_included: {
    vi: "Phí đỗ xe included",
    en: "Parking included",
  },
  airport_transfer: {
    vi: "Đưa đón sân bay",
    en: "Airport transfer",
  },
  // Policies
  dog_friendly: { vi: "Cho phép chó", en: "Dog friendly" },
  cat_friendly: { vi: "Cho phép mèo", en: "Cat friendly" },
  children_welcome: { vi: "Trẻ em", en: "Children welcome" },
  non_smoking: { vi: "Không hút thuốc", en: "Non-smoking" },
};

export type AmenityGroupId =
  | "wellness"
  | "outdoor_family"
  | "community_work"
  | "convenience"
  | "parking_transport"
  | "safety_operations"
  | "unit"
  | "services"
  | "policies";

export interface AmenityGroup {
  id: AmenityGroupId;
  label: LocalizedText;
  amenities: readonly Amenity[];
}

/** Amenity groups used by the filters modal, admin form and listing chips. */
export const AMENITY_GROUPS: readonly AmenityGroup[] = [
  {
    id: "wellness",
    label: { vi: "Sức khỏe & thư giãn", en: "Wellness & leisure" },
    amenities: ["pool", "gym", "yoga_studio", "spa", "sauna", "jacuzzi"],
  },
  {
    id: "outdoor_family",
    label: { vi: "Ngoài trời & gia đình", en: "Outdoor & family" },
    amenities: [
      "garden",
      "park",
      "playground",
      "kids_club",
      "bbq_area",
      "rooftop_terrace",
      "outdoor_area",
      "tennis_court",
      "sports_court",
      "jogging_track",
    ],
  },
  {
    id: "community_work",
    label: { vi: "Cộng đồng & làm việc", en: "Community & work" },
    amenities: ["clubhouse", "coworking_space", "library", "cinema"],
  },
  {
    id: "convenience",
    label: { vi: "Tiện lợi", en: "Convenience" },
    amenities: [
      "mini_mart",
      "supermarket",
      "restaurant_cafe",
      "pharmacy",
      "clinic",
    ],
  },
  {
    id: "parking_transport",
    label: { vi: "Đỗ xe & di chuyển", en: "Parking & transport" },
    amenities: ["parking", "motorbike_parking", "ev_charging", "shuttle_bus"],
  },
  {
    id: "safety_operations",
    label: { vi: "An ninh & vận hành", en: "Safety & operations" },
    amenities: [
      "elevator",
      "reception",
      "concierge",
      "security",
      "cctv",
      "access_control",
      "backup_generator",
      "fire_protection",
      "wheelchair_access",
    ],
  },
  {
    id: "unit",
    label: { vi: "Trong căn hộ", en: "In-unit" },
    amenities: [
      "furnished",
      "partially_furnished",
      "air_conditioning",
      "kitchen",
      "refrigerator",
      "microwave_oven",
      "dishwasher",
      "washer_dryer",
      "tv_cable",
      "wifi",
      "balcony",
      "private_terrace",
      "private_garden",
      "private_pool",
      "bathtub",
      "walk_in_closet",
      "storage",
      "maid_room",
      "private_entrance",
      "high_ceilings",
      "smart_home",
    ],
  },
  {
    id: "services",
    label: { vi: "Dịch vụ & quản lý", en: "Services & management" },
    amenities: [
      "housekeeping",
      "cleaning_included",
      "laundry_service",
      "room_service",
      "maintenance",
      "property_management",
      "utilities_included",
      "management_fee_included",
      "parking_included",
      "airport_transfer",
    ],
  },
  {
    id: "policies",
    label: { vi: "Chính sách", en: "Policies" },
    amenities: [
      "dog_friendly",
      "cat_friendly",
      "children_welcome",
      "non_smoking",
    ],
  },
];

export const UNIT_FEATURE_LABELS: Record<UnitFeature, LocalizedText> = {
  balcony: { vi: "Ban công", en: "Balcony" },
  windows: { vi: "Cửa sổ", en: "Windows" },
  western_bathroom: {
    vi: "Phòng tắm kiểu Tây",
    en: "Western-style bathroom",
  },
};

/** Longer explanation for the admin editor. */
export const UNIT_FEATURE_HINTS: Record<UnitFeature, LocalizedText> = {
  balcony: {
    vi: "Căn có ban công riêng.",
    en: "The unit has its own balcony.",
  },
  windows: {
    vi: "Căn có cửa sổ thông gió hoặc ánh sáng tự nhiên.",
    en: "The unit has external windows for light or ventilation.",
  },
  western_bathroom: {
    vi: "Bồn cầu ngồi và vách ngăn khu vực tắm.",
    en: "Seated toilet and a shower separated by a partition.",
  },
};

export const VIEW_LABELS: Record<ViewId, LocalizedText> = {
  sea: { vi: "View biển", en: "Sea view" },
  river: { vi: "View sông", en: "River view" },
  city: { vi: "View thành phố", en: "City view" },
  mountain: { vi: "View núi", en: "Mountain view" },
  beachfront: { vi: "Mặt tiền biển", en: "Beachfront" },
  riverfront: { vi: "Mặt tiền sông", en: "Riverfront" },
  lake: { vi: "View hồ", en: "Lake view" },
  park: { vi: "View công viên", en: "Park view" },
  garden: { vi: "View sân vườn", en: "Garden view" },
  pool: { vi: "View hồ bơi", en: "Pool view" },
  golf: { vi: "View sân golf", en: "Golf view" },
  bridge: { vi: "View cầu", en: "Bridge view" },
  landmark: { vi: "View landmark", en: "Landmark view" },
  main_street: { vi: "Mặt tiền đường lớn", en: "Main street" },
  walk_to_beach: { vi: "Đi bộ ra biển", en: "Walk to beach" },
  walk_to_river: { vi: "Đi bộ ra sông", en: "Walk to river" },
};

export interface ViewGroup {
  id: string;
  label: LocalizedText;
  views: readonly ViewId[];
}

export const VIEW_GROUPS: readonly ViewGroup[] = [
  {
    id: "views",
    label: { vi: "Tầm nhìn", en: "Views" },
    views: [
      "sea",
      "river",
      "city",
      "mountain",
      "lake",
      "park",
      "garden",
      "pool",
      "golf",
      "bridge",
      "landmark",
    ],
  },
  {
    id: "location",
    label: { vi: "Vị trí", en: "Location" },
    views: [
      "beachfront",
      "riverfront",
      "main_street",
      "walk_to_beach",
      "walk_to_river",
    ],
  },
];
