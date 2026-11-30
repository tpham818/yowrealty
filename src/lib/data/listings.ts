import type { Listing } from "@/types/listing";

import { RENT_LISTINGS } from "./rent";
import { SALE_LISTINGS } from "./sale";

/**
 * The full fixture set. UI code must read listings through
 * `@/lib/listings/repository`, never by importing this array directly.
 */
export const ALL_LISTINGS: Listing[] = [...SALE_LISTINGS, ...RENT_LISTINGS];
