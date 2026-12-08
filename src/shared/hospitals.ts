/**
 * Coarse, public coordinates for hospitals and district centroids in Nepal.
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

/** Major hospitals we already see in requests. Keys are normalized (lowercase). */
const HOSPITALS: Record<string, Coords> = {
  "lumbini provincial hospital": { lat: 27.6833, lng: 83.4333 },
  "bir hospital": { lat: 27.7056, lng: 85.3156 },
  "tribhuvan university teaching hospital": { lat: 27.7369, lng: 85.3314 },
  "patan hospital": { lat: 27.6686, lng: 85.3247 },
  "kathmandu medical college": { lat: 27.7172, lng: 85.324 },
  "nepal medical college": { lat: 27.722, lng: 85.379 },
  "b p koirala institute of health sciences": { lat: 26.8167, lng: 87.2833 },
  "manipal teaching hospital": { lat: 28.2096, lng: 83.9856 },
  "western regional hospital": { lat: 28.2096, lng: 83.9856 },
  "dhulikhel hospital": { lat: 27.6211, lng: 85.5544 },
  "chitwan medical college": { lat: 27.6833, lng: 84.4333 },
};

/** District centroids as a fallback when the hospital is unknown. */
const DISTRICTS: Record<string, Coords> = {
  rupandehi: { lat: 27.6, lng: 83.4 },
  kathmandu: { lat: 27.7172, lng: 85.324 },
  lalitpur: { lat: 27.6686, lng: 85.3247 },
  bhaktapur: { lat: 27.671, lng: 85.4298 },
  chitwan: { lat: 27.6833, lng: 84.4333 },
  kaski: { lat: 28.2096, lng: 83.9856 },
  morang: { lat: 26.4833, lng: 87.5 },
  sunsari: { lat: 26.8167, lng: 87.2833 },
  kavrepalanchok: { lat: 27.6211, lng: 85.5544 },
};

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function hospitalCoordinates(
  hospitalName: string,
  district: string,
): Coords | null {
  const key = normalize(hospitalName);
  if (HOSPITALS[key]) return HOSPITALS[key];
  // Try a contains match for partial names.
  for (const [name, coords] of Object.entries(HOSPITALS)) {
    if (key.includes(name) || name.includes(key)) return coords;
  }
  const d = normalize(district);
  if (DISTRICTS[d]) return DISTRICTS[d];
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