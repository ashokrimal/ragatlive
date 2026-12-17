import type { CountryPack } from "@/data/countries/types";
import { haversineKm, type Coords } from "./hospitals";

function matchDistrict(pack: CountryPack, rawName: string): string | null {
  const normalized = rawName.trim().toLowerCase();
  const found = pack.districts.find(
    (district) => district.name.toLowerCase() === normalized,
  );
  return found ? found.name : null;
}

/**
 * All district coordinates known to a pack: map coordinates first, then any
 * district centroid that is missing from the map data.
 */
export function districtPoints(pack: CountryPack): Array<[string, Coords]> {
  const points: Array<[string, Coords]> = [];
  const seen = new Set<string>();

  for (const [name, coords] of Object.entries(pack.map?.coordinates ?? {})) {
    const district = matchDistrict(pack, name);
    if (district && !seen.has(district)) {
      points.push([district, coords]);
      seen.add(district);
    }
  }

  for (const [name, coords] of Object.entries(pack.districtCentroids ?? {})) {
    const district = matchDistrict(pack, name);
    if (district && !seen.has(district)) {
      points.push([district, coords]);
      seen.add(district);
    }
  }

  return points;
}

/** Pick the district whose known point is closest to the given coordinates. */
export function nearestDistrict(
  lat: number,
  lng: number,
  pack: CountryPack,
): string | null {
  let best: string | null = null;
  let bestDistance = Infinity;
  const here = { lat, lng };

  for (const [name, coords] of districtPoints(pack)) {
    const distance = haversineKm(here, coords);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = name;
    }
  }

  return best;
}
