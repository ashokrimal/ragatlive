import { getActiveCountryPack, getCountryPack } from "@/data/countries";
import type { CountryPack } from "@/data/countries/types";
import type { BloodGroup, PublicRequest, Urgency } from "@/shared/types";

export interface RequestMapMarker {
  shortCode: string;
  bloodGroup: BloodGroup;
  urgency: Urgency;
  hospitalName: string;
  district: string;
  /** Percentage from the left of the map. */
  left: number;
  /** Percentage from the top of the map. */
  top: number;
}

const JITTER: Array<[number, number]> = [
  [0, 0],
  [-2.4, 1.6],
  [2.4, -1.6],
  [-3.2, -2.2],
  [3.2, 2.2],
  [0, -3.2],
  [0, 3.2],
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Project a coordinate into a 0–100 square for the SVG map. */
export function projectPoint(
  lat: number,
  lng: number,
  packOrCode?: string | CountryPack,
): { x: number; y: number } {
  const bounds = getCountryPack(packOrCode).map?.bounds;
  if (!bounds) return { x: 0, y: 0 };
  const { minLat, maxLat, minLng, maxLng } = bounds;
  return {
    x: clamp(((lng - minLng) / (maxLng - minLng)) * 100, 0, 100),
    y: clamp(((maxLat - lat) / (maxLat - minLat)) * 100, 0, 100),
  };
}

/** The active pack's outline, as SVG polygon points. */
export function outlinePoints(
  packOrCode?: string | CountryPack,
): string {
  const pack = getCountryPack(packOrCode);
  const outline = pack.map?.outline ?? [];
  return outline
    .map(([lat, lng]) => {
      const point = projectPoint(lat, lng, pack);
      return `${point.x.toFixed(2)},${point.y.toFixed(2)}`;
    })
    .join(" ");
}

export function projectNepalPoint(
  lat: number,
  lng: number,
  packOrCode?: string | CountryPack,
): { x: number; y: number } {
  return projectPoint(lat, lng, packOrCode);
}

export function nepalOutlinePoints(
  packOrCode?: string | CountryPack,
): string {
  return outlinePoints(packOrCode);
}

/**
 * Turn the visible requests into map pins. A district can have several
 * requests, so pins are spread a little instead of covering each other.
 * Unknown districts are skipped, and no contact data enters a marker.
 */
export function requestMapMarkers(requests: PublicRequest[]): RequestMapMarker[] {
  const seenPerDistrict = new Map<string, number>();
  const markers: RequestMapMarker[] = [];

  for (const request of requests) {
    const point = getActiveCountryPack().map?.coordinates[request.district];
    if (!point) continue;

    const index = seenPerDistrict.get(request.district) ?? 0;
    seenPerDistrict.set(request.district, index + 1);
    const [dx, dy] = JITTER[index % JITTER.length];
    const projected = projectPoint(point.lat, point.lng);

    markers.push({
      shortCode: request.shortCode,
      bloodGroup: request.bloodGroup,
      urgency: request.urgency,
      hospitalName: request.hospitalName,
      district: request.district,
      left: clamp(projected.x + dx, 2, 98),
      top: clamp(projected.y + dy, 2, 98),
    });
  }

  return markers;
}
