export interface DistrictInfo {
  name: string;
  province: string;
  cities: string[];
  hospitals: string[];
}

export interface CountryPhoneRules {
  /** International calling code without the leading plus, e.g. "977". */
  callingCode: string;
  /** Number of digits in a national mobile number. */
  nationalLength: number;
  /** Optional domestic trunk prefix stripped before validation, e.g. "0". */
  trunkPrefix?: string;
  /** Pattern the national digits (no calling code, no trunk) must match. */
  nationalPattern: RegExp;
  /** Short hint shown in error messages, e.g. "98XXXXXXXX". */
  placeholderHint: string;
  /** Full example number in E.164 form, e.g. "+9779812345678". */
  example: string;
}

export interface MapBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export interface CountryMapData {
  bounds: MapBounds;
  /** Country outline as [lat, lng] pairs. */
  outline: Array<[number, number]>;
  coordinates: Record<string, { lat: number; lng: number }>;
  /** The projected coordinate space used by the outline and regions. */
  viewBox?: { width: number; height: number };
  /**
   * Real administrative outlines already projected into `viewBox` units.
   * `path` is a list of `x,y` points that forms one closed ring.
   */
  regions?: Array<{ name: string; path: string }>;
}

/**
 * One country's data pack. Adding a country means adding a pack like this
 * and registering it in `./index.ts`; core code reads the active pack.
 * See docs/adding-a-country.md.
 */
export interface CountryPack {
  /** Lowercase ISO 3166-1 alpha-2 code, e.g. "np". Stored on records. */
  code: string;
  name: string;
  /** Adjective used in messages, e.g. "Nepali". */
  demonym: string;
  /** Interface language code from src/shared/i18n, e.g. "ne". */
  defaultLanguage: string;
  provinces: string[];
  districts: DistrictInfo[];
  /** Lowercase shorthand (city or code) -> district name. */
  aliases: Record<string, string>;
  /** Optional native-script place name -> district name pairs for parsers. */
  placeNames?: Array<[string, string]>;
  phone: CountryPhoneRules;
  labels: { district: string; province: string };
  /** Optional coarse map data. Packs without it simply show no map pins. */
  map?: CountryMapData;
  /** Optional coarse hospital coordinates for proximity matching. */
  hospitalCoordinates?: Record<string, { lat: number; lng: number }>;
  /** Optional district centroids for proximity matching fallback. */
  districtCentroids?: Record<string, { lat: number; lng: number }>;
}
