/**
 * Compatibility shim. Nepal data now lives in the "np" country pack
 * (src/data/countries/np). New code should use the pack registry in
 * src/data/countries instead of importing this file.
 */
import {
  allHospitals,
  districtFromCity as districtFromCityForPack,
  getDistrict as getDistrictForPack,
  resolveDistrict as resolveDistrictForPack,
} from "./countries";
import { NP_PACK } from "./countries/np";
import type { DistrictInfo } from "./countries/types";

export type { DistrictInfo };
export type Province = string;

export const PROVINCES: string[] = NP_PACK.provinces;
export const DISTRICTS: DistrictInfo[] = NP_PACK.districts;
export const DISTRICT_NAMES = DISTRICTS.map((d) => d.name);
export const ALL_HOSPITALS = allHospitals(NP_PACK);

export function getDistrict(name: string): DistrictInfo | undefined {
  return getDistrictForPack(name, NP_PACK);
}

export function districtFromCity(city: string): DistrictInfo | undefined {
  return districtFromCityForPack(city, NP_PACK);
}

export function resolveDistrict(text: string): DistrictInfo | undefined {
  return resolveDistrictForPack(text, NP_PACK);
}
