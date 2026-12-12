import {
  DISTRICT_COORDINATES,
  NEPAL_MAP_BOUNDS,
  NEPAL_OUTLINE,
} from "@/data/nepal-district-coordinates";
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

/** Project a Nepal coordinate into a 0–100 square for the SVG map. */
export function projectNepalPoint(lat: number, lng: number): { x: number; y: number } {
  const { minLat, maxLat, minLng, maxLng } = NEPAL_MAP_BOUNDS;
  return {
    x: clamp(((lng - minLng) / (maxLng - minLng)) * 100, 0, 100),
    y: clamp(((maxLat - lat) / (maxLat - minLat)) * 100, 0, 100),
  };
}

/** The Nepal outline, as SVG polygon points. */
export function nepalOutlinePoints(): string {
  return NEPAL_OUTLINE.map(([lat, lng]) => {
    const point = projectNepalPoint(lat, lng);
    return `${point.x.toFixed(2)},${point.y.toFixed(2)}`;
  }).join(" ");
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
    const point = DISTRICT_COORDINATES[request.district];
    if (!point) continue;

    const index = seenPerDistrict.get(request.district) ?? 0;
    seenPerDistrict.set(request.district, index + 1);
    const [dx, dy] = JITTER[index % JITTER.length];
    const projected = projectNepalPoint(point.lat, point.lng);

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
