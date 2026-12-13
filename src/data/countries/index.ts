import { IN_PACK } from "./in";
import { NP_PACK } from "./np";
import type { CountryPack, DistrictInfo } from "./types";

export type { CountryPack, CountryPhoneRules, DistrictInfo } from "./types";

export const COUNTRY_PACKS: Record<string, CountryPack> = {
  np: NP_PACK,
  in: IN_PACK,
};

export const DEFAULT_COUNTRY_CODE = "np";

export function listCountryPacks(): CountryPack[] {
  return Object.values(COUNTRY_PACKS);
}

export function isCountryCode(value: unknown): value is string {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(
      COUNTRY_PACKS,
      value.trim().toLowerCase(),
    )
  );
}

/**
 * The configured country code: NEXT_PUBLIC_COUNTRY_CODE (readable by both
 * server and browser code), then COUNTRY_CODE on the server. Unknown or
 * unset values fall back to the default pack so the app keeps running
 * exactly as before.
 */
export function countryCodeFromEnv(): string {
  const configured =
    process.env.NEXT_PUBLIC_COUNTRY_CODE?.trim() ||
    process.env.COUNTRY_CODE?.trim();
  if (configured && isCountryCode(configured)) {
    return configured.trim().toLowerCase();
  }
  return DEFAULT_COUNTRY_CODE;
}

export function getActiveCountryPack(): CountryPack {
  return COUNTRY_PACKS[countryCodeFromEnv()];
}

/** Resolve a pack object, a code, or nothing (the active pack). */
export function getCountryPack(
  codeOrPack?: string | CountryPack | null,
): CountryPack {
  if (codeOrPack && typeof codeOrPack === "object") return codeOrPack;
  if (codeOrPack && isCountryCode(codeOrPack)) {
    return COUNTRY_PACKS[codeOrPack.trim().toLowerCase()];
  }
  return getActiveCountryPack();
}

export function getDistricts(
  packOrCode?: string | CountryPack | null,
): DistrictInfo[] {
  return getCountryPack(packOrCode).districts;
}

export function getProvinces(
  packOrCode?: string | CountryPack | null,
): string[] {
  return getCountryPack(packOrCode).provinces;
}

export function getDistrictNames(
  packOrCode?: string | CountryPack | null,
): string[] {
  return getDistricts(packOrCode).map((d) => d.name);
}

export function getDistrict(
  name: string,
  packOrCode?: string | CountryPack | null,
): DistrictInfo | undefined {
  const cleaned = name.trim().toLowerCase();
  return getDistricts(packOrCode).find(
    (d) =>
      d.name.toLowerCase() === cleaned ||
      d.cities.some((c) => c.toLowerCase() === cleaned),
  );
}

export function districtFromCity(
  city: string,
  packOrCode?: string | CountryPack | null,
): DistrictInfo | undefined {
  const cleaned = city.trim().toLowerCase();
  return getDistricts(packOrCode).find((d) =>
    d.cities.some((c) => c.toLowerCase() === cleaned),
  );
}

/** Resolve free text (district, city or pack alias) to a district. */
export function resolveDistrict(
  text: string,
  packOrCode?: string | CountryPack | null,
): DistrictInfo | undefined {
  const pack = getCountryPack(packOrCode);
  const lower = text.trim().toLowerCase();
  const alias = pack.aliases[lower];
  if (alias) return getDistrict(alias, pack);
  return getDistrict(text, pack);
}

export function allHospitals(
  packOrCode?: string | CountryPack | null,
): Array<{ hospital: string; district: string; city: string }> {
  return getDistricts(packOrCode).flatMap((d) =>
    d.hospitals.map((h) => ({
      hospital: h,
      district: d.name,
      city: d.cities[0],
    })),
  );
}

/** The filter the district picker applies to a pack's districts. */
export function filterDistricts(
  query: string,
  packOrCode?: string | CountryPack | null,
): DistrictInfo[] {
  const districts = getDistricts(packOrCode);
  const q = query.trim().toLowerCase();
  if (!q) return districts;
  return districts.filter(
    (d) =>
      d.name.toLowerCase().includes(q) ||
      d.province.toLowerCase().includes(q),
  );
}

/** Normalise a number for one pack to E.164 (+<callingCode><national>). */
export function normalizePhoneForPack(
  raw: string,
  packOrCode?: string | CountryPack | null,
): string | null {
  if (!raw) return null;
  const pack = getCountryPack(packOrCode);
  const { callingCode, nationalLength, trunkPrefix, nationalPattern } =
    pack.phone;
  let local = raw.replace(/[^\d]/g, "");

  if (local.startsWith(`00${callingCode}`)) {
    local = local.slice(callingCode.length + 2);
  } else if (
    local.startsWith(callingCode) &&
    local.length > nationalLength
  ) {
    local = local.slice(callingCode.length);
  } else if (
    trunkPrefix &&
    local.startsWith(trunkPrefix) &&
    local.length === nationalLength + trunkPrefix.length
  ) {
    local = local.slice(trunkPrefix.length);
  }

  if (!nationalPattern.test(local)) return null;
  return `+${callingCode}${local}`;
}

/** Find the pack whose calling code prefixes these digits, longest first. */
export function detectPackForPhone(
  raw: string,
): CountryPack | null {
  const digits = raw.replace(/[^\d]/g, "");
  const bare = digits.startsWith("00") ? digits.slice(2) : digits;
  const sorted = [...listCountryPacks()].sort(
    (a, b) => b.phone.callingCode.length - a.phone.callingCode.length,
  );
  for (const pack of sorted) {
    if (
      bare.startsWith(pack.phone.callingCode) &&
      bare.length > pack.phone.nationalLength
    ) {
      return pack;
    }
  }
  return null;
}

/** Mask a number for one pack: +977 98******78 style, generic in length. */
export function maskPhoneForPack(
  phone: string | null | undefined,
  packOrCode?: string | CountryPack | null,
): string | null {
  if (!phone) return null;
  const explicit = packOrCode ? getCountryPack(packOrCode) : null;
  const pack = explicit ?? detectPackForPhone(phone) ?? getActiveCountryPack();
  const { callingCode, nationalLength } = pack.phone;
  const digits = phone.replace(/[^\d]/g, "");
  const local = digits.startsWith(callingCode)
    ? digits.slice(callingCode.length)
    : digits;
  if (local.length !== nationalLength) return "hidden";
  return `+${callingCode} ${local.slice(0, 2)}${"*".repeat(local.length - 4)}${local.slice(-2)}`;
}

/** Source of a pack's national pattern, for building search regexes. */
export function phonePatternSource(
  packOrCode?: string | CountryPack | null,
): string {
  return getCountryPack(packOrCode)
    .phone.nationalPattern.source.replace(/^\^/, "").replace(/\$$/, "");
}
