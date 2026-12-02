import {
  AccessibilityIcon,
  AppWindowIcon,
  ArrowUpDownIcon,
  BabyIcon,
  BathIcon,
  BellIcon,
  BikeIcon,
  BookOpenIcon,
  Building2Icon,
  BusIcon,
  CameraIcon,
  CarIcon,
  CatIcon,
  CigaretteOffIcon,
  CoffeeIcon,
  CookingPotIcon,
  DogIcon,
  DoorOpenIcon,
  DropletsIcon,
  DumbbellIcon,
  FenceIcon,
  FilmIcon,
  FlameIcon,
  Flower2Icon,
  FootprintsIcon,
  HomeIcon,
  LandmarkIcon,
  LaptopIcon,
  MapPinIcon,
  MountainIcon,
  PillIcon,
  PlugZapIcon,
  RouteIcon,
  ShieldCheckIcon,
  ShirtIcon,
  ShoppingCartIcon,
  SofaIcon,
  SparklesIcon,
  StethoscopeIcon,
  SunIcon,
  TreePineIcon,
  TreesIcon,
  TrophyIcon,
  TvIcon,
  WashingMachineIcon,
  WavesIcon,
  WifiIcon,
  WindIcon,
  ZapIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import type { Locale } from "@/i18n/routing";
import {
  AMENITY_GROUPS,
  AMENITY_LABELS,
  UNIT_FEATURE_HINTS,
  UNIT_FEATURE_LABELS,
  VIEW_GROUPS,
  VIEW_LABELS,
} from "@/lib/data/taxonomy";
import type { Amenity, Listing, UnitFeature, ViewId } from "@/types/listing";

const AMENITY_ICONS: Partial<Record<Amenity, LucideIcon>> = {
  pool: WavesIcon,
  gym: DumbbellIcon,
  yoga_studio: Flower2Icon,
  spa: Flower2Icon,
  sauna: FlameIcon,
  jacuzzi: WavesIcon,
  garden: TreesIcon,
  park: TreePineIcon,
  playground: BabyIcon,
  kids_club: BabyIcon,
  bbq_area: FlameIcon,
  rooftop_terrace: SunIcon,
  outdoor_area: SunIcon,
  tennis_court: TrophyIcon,
  sports_court: TrophyIcon,
  jogging_track: RouteIcon,
  clubhouse: HomeIcon,
  coworking_space: LaptopIcon,
  library: BookOpenIcon,
  cinema: FilmIcon,
  mini_mart: ShoppingCartIcon,
  supermarket: ShoppingCartIcon,
  restaurant_cafe: CoffeeIcon,
  pharmacy: PillIcon,
  clinic: StethoscopeIcon,
  parking: CarIcon,
  motorbike_parking: BikeIcon,
  ev_charging: PlugZapIcon,
  shuttle_bus: BusIcon,
  elevator: ArrowUpDownIcon,
  reception: BellIcon,
  concierge: BellIcon,
  security: ShieldCheckIcon,
  cctv: CameraIcon,
  access_control: ShieldCheckIcon,
  backup_generator: ZapIcon,
  fire_protection: FlameIcon,
  wheelchair_access: AccessibilityIcon,
  furnished: SofaIcon,
  partially_furnished: SofaIcon,
  air_conditioning: WindIcon,
  kitchen: CookingPotIcon,
  microwave_oven: CookingPotIcon,
  dishwasher: SparklesIcon,
  washer_dryer: WashingMachineIcon,
  tv_cable: TvIcon,
  wifi: WifiIcon,
  balcony: SunIcon,
  private_terrace: SunIcon,
  private_garden: TreesIcon,
  private_pool: WavesIcon,
  bathtub: BathIcon,
  private_entrance: DoorOpenIcon,
  smart_home: HomeIcon,
  housekeeping: SparklesIcon,
  cleaning_included: SparklesIcon,
  laundry_service: ShirtIcon,
  room_service: BellIcon,
  property_management: Building2Icon,
  utilities_included: ZapIcon,
  parking_included: CarIcon,
  airport_transfer: BusIcon,
  dog_friendly: DogIcon,
  cat_friendly: CatIcon,
  children_welcome: BabyIcon,
  non_smoking: CigaretteOffIcon,
};

const VIEW_ICONS: Partial<Record<ViewId, LucideIcon>> = {
  sea: WavesIcon,
  river: DropletsIcon,
  city: Building2Icon,
  mountain: MountainIcon,
  beachfront: WavesIcon,
  riverfront: DropletsIcon,
  lake: WavesIcon,
  park: TreesIcon,
  garden: Flower2Icon,
  pool: WavesIcon,
  golf: TrophyIcon,
  bridge: LandmarkIcon,
  landmark: LandmarkIcon,
  main_street: RouteIcon,
  walk_to_beach: FootprintsIcon,
  walk_to_river: FootprintsIcon,
};

const UNIT_FEATURE_ICONS: Record<UnitFeature, LucideIcon> = {
  balcony: FenceIcon,
  windows: AppWindowIcon,
  western_bathroom: BathIcon,
};

export interface ListingFeaturesProps {
  listing: Listing;
  locale: Locale;
  /** Unit-only features shown on a unit page. */
  unitFeatures?: UnitFeature[];
}

/** Unit features, amenities and views as outlined chips. */
export function ListingFeatures({
  listing,
  locale,
  unitFeatures = [],
}: ListingFeaturesProps) {
  const t = useTranslations("listing.detail");

  if (
    listing.amenities.length === 0 &&
    listing.views.length === 0 &&
    unitFeatures.length === 0
  ) {
    return null;
  }

  return (
    <div className="space-y-6">
      {unitFeatures.length > 0 ? (
        <section
          aria-labelledby="listing-unit-features-heading"
          className="space-y-3"
        >
          <h2
            id="listing-unit-features-heading"
            className="font-display text-xl font-semibold text-ink"
          >
            {t("unitFeatures")}
          </h2>

          <ul className="flex flex-wrap gap-2">
            {unitFeatures.map((feature) => {
              const Icon = UNIT_FEATURE_ICONS[feature];

              return (
                <li
                  key={feature}
                  title={UNIT_FEATURE_HINTS[feature][locale]}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-sm text-ink"
                >
                  <Icon
                    aria-hidden="true"
                    className="size-4 text-muted-foreground"
                  />
                  {UNIT_FEATURE_LABELS[feature][locale]}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {listing.amenities.length > 0 ? (
        <section
          aria-labelledby="listing-amenities-heading"
          className="space-y-3"
        >
          <h2
            id="listing-amenities-heading"
            className="font-display text-xl font-semibold text-ink"
          >
            {t("amenities")}
          </h2>

          <div className="space-y-4">
            {AMENITY_GROUPS.map((group) => {
              const items = group.amenities.filter((amenity) =>
                listing.amenities.includes(amenity),
              );

              if (items.length === 0) {
                return null;
              }

              return (
                <div key={group.id}>
                  <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {group.label[locale]}
                  </h3>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {items.map((amenity) => {
                      const Icon = AMENITY_ICONS[amenity] ?? SparklesIcon;

                      return (
                        <li
                          key={amenity}
                          className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-sm text-ink"
                        >
                          <Icon
                            aria-hidden="true"
                            className="size-4 text-muted-foreground"
                          />
                          {AMENITY_LABELS[amenity][locale]}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {listing.views.length > 0 ? (
        <section aria-labelledby="listing-views-heading" className="space-y-3">
          <h2
            id="listing-views-heading"
            className="font-display text-xl font-semibold text-ink"
          >
            {t("views")}
          </h2>

          <div className="space-y-4">
            {VIEW_GROUPS.map((group) => {
              const items = group.views.filter((view) =>
                listing.views.includes(view),
              );

              if (items.length === 0) {
                return null;
              }

              return (
                <div key={group.id}>
                  <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {group.label[locale]}
                  </h3>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {items.map((view) => {
                      const Icon = VIEW_ICONS[view] ?? MapPinIcon;

                      return (
                        <li
                          key={view}
                          className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-sm text-ink"
                        >
                          <Icon
                            aria-hidden="true"
                            className="size-4 text-muted-foreground"
                          />
                          {VIEW_LABELS[view][locale]}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
