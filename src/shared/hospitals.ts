/**
 * Coarse, public coordinates for hospitals and district centroids.
 * The data lives in the active country pack (src/data/countries).
 *
 * These are used only to rank donor alerts by proximity to the hospital named
 * on a request. Donor coordinates are never stored at this precision — only a
 * coarse, opt-in, ~1 km bucket is kept on the donor record — and are never
 * rendered publicly.
 */

export interface Coords {
  lat: number;
  lng: number;
}

import { getActiveCountryPack } from "@/data/countries";

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function hospitalCoordinates(
  hospitalName: string,
  district: string,
): Coords | null {
  const pack = getActiveCountryPack();
  const hospitals = pack.hospitalCoordinates ?? {};
  const key = normalize(hospitalName);
  if (hospitals[key]) return hospitals[key];
  for (const [name, coords] of Object.entries(hospitals)) {
    if (key.includes(name) || name.includes(key)) return coords;
  }
  const d = normalize(district);
  const centroids = pack.districtCentroids ?? {};
  if (centroids[d]) return centroids[d];
  return null;
}

export function haversineKm(a: Coords, b: Coords): number {
  const R = 6371;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Round a coordinate to a coarse ~1 km bucket for privacy. */
export function coarseCoord(value: number): number {
  return Math.round(value * 100) / 100;
}
