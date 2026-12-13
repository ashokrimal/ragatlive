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

export interface RequestMapPoint {
  x: number;
  y: number;
}

/** Offsets as a share of the map, so pins in one district do not cover each other. */
const JITTER: Array<[number, number]> = [
  [0, 0],
  [-0.012, 0.009],
  [0.012, -0.009],
  [-0.018, -0.012],
  [0.018, 0.012],
  [0, -0.016],
  [0, 0.016],
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** The projected coordinate space used by the map SVG. */
export function mapViewBox(packOrCode?: string | CountryPack): {
  width: number;
  height: number;
} {
  return getCountryPack(packOrCode).map?.viewBox ?? { width: 100, height: 100 };
}

/**
 * Project latitude and longitude into the map's viewBox units.
 * Country packs with real geometry define a viewBox whose aspect ratio
 * already corrects for latitude, so both axes use a simple linear fit.
 */
export function projectPoint(
  lat: number,
  lng: number,
  packOrCode?: string | CountryPack,
): RequestMapPoint {
  const pack = getCountryPack(packOrCode);
  const bounds = pack.map?.bounds;
  if (!bounds) return { x: 0, y: 0 };
  const view = mapViewBox(pack);
  const { minLat, maxLat, minLng, maxLng } = bounds;
  return {
    x: clamp(((lng - minLng) / (maxLng - minLng)) * view.width, 0, view.width),
    y: clamp(((maxLat - lat) / (maxLat - minLat)) * view.height, 0, view.height),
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
): RequestMapPoint {
  return projectPoint(lat, lng, packOrCode);
}

export function nepalOutlinePoints(
  packOrCode?: string | CountryPack,
): string {
  return outlinePoints(packOrCode);
}

/** A district's centre as a percentage of the map, for an HTML overlay pin. */
export function districtMapPosition(
  district: string,
  packOrCode?: string | CountryPack,
): { left: number; top: number } | null {
  const pack = getCountryPack(packOrCode);
  const point = pack.map?.coordinates[district];
  if (!point) return null;
  const projected = projectPoint(point.lat, point.lng, pack);
  const view = mapViewBox(pack);
  return {
    left: (projected.x / view.width) * 100,
    top: (projected.y / view.height) * 100,
  };
}

/**
 * Turn the visible requests into map pins. A district can have several
 * requests, so pins are spread a little instead of covering each other.
 * Unknown districts are skipped, and no contact data enters a marker.
 */
export function requestMapMarkers(requests: PublicRequest[]): RequestMapMarker[] {
  const seenPerDistrict = new Map<string, number>();
  const markers: RequestMapMarker[] = [];
  const pack = getActiveCountryPack();
  const view = mapViewBox(pack);

  for (const request of requests) {
    const point = pack.map?.coordinates[request.district];
    if (!point) continue;

    const index = seenPerDistrict.get(request.district) ?? 0;
    seenPerDistrict.set(request.district, index + 1);
    const [dx, dy] = JITTER[index % JITTER.length];
    const projected = projectPoint(point.lat, point.lng, pack);

    markers.push({
      shortCode: request.shortCode,
      bloodGroup: request.bloodGroup,
      urgency: request.urgency,
      hospitalName: request.hospitalName,
      district: request.district,
      left: clamp(
        (projected.x / view.width) * 100 + dx * 100,
        2,
        98,
      ),
      top: clamp((projected.y / view.height) * 100 + dy * 100, 2, 98),
    });
  }

  return markers;
}
