/**
 * Compatibility shim. Nepal map data now lives in the "np" country pack
 * (src/data/countries/np). New code should use the pack registry.
 */
import { NP_PACK } from "./countries/np";

export type { DistrictCoordinate } from "./countries/np";

export const NEPAL_MAP_BOUNDS = NP_PACK.map!.bounds;
export const NEPAL_OUTLINE = NP_PACK.map!.outline;
export const DISTRICT_COORDINATES = NP_PACK.map!.coordinates;
