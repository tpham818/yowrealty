import type { Listing } from "@/types/listing";

import { RENT_LISTINGS } from "./rent";
import { SALE_LISTINGS } from "./sale";

/**
 * The launch fixture set: seed input and expected-output data for parity tests.
 * Runtime listings come from Postgres through `@/lib/listings/repository`;
 * change real listings through the staff dashboard, not this array.
 */
export const ALL_LISTINGS: Listing[] = [...SALE_LISTINGS, ...RENT_LISTINGS];
