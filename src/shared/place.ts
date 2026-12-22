export interface Coordinates {
  lat: number;
  lng: number;
}

/**
 * True when a point has a real location. Community submissions use 0,0 as a
 * placeholder because the form does not ask for coordinates.
 */
export function hasCoordinates(
  point: Partial<Coordinates> | null | undefined,
): point is Coordinates {
  return Boolean(
    point &&
      Number.isFinite(point.lat) &&
      Number.isFinite(point.lng) &&
      (point.lat !== 0 || point.lng !== 0),
  );
}

export function distanceKm(a: Coordinates, b: Coordinates): number {
  const radius = 6371;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * radius * Math.asin(Math.sqrt(h));
}

/** Distance from an origin, or Infinity when either point has no location. */
export function distanceKmIfKnown(
  origin: Partial<Coordinates> | null | undefined,
  place: Partial<Coordinates> | null | undefined,
): number {
  if (!hasCoordinates(origin) || !hasCoordinates(place)) {
    return Number.POSITIVE_INFINITY;
  }
  return distanceKm(origin, place);
}

/**
 * Place text for display.
 *
 * Parts that already contain another part are not repeated. For example
 * "Bharatpur, Chitwan" plus "Chitwan" prints once, and "Kathmandu" plus
 * "Kathmandu" prints once. Empty parts are skipped.
 */
export function formatPlace(...parts: string[]): string {
  const segments: string[] = [];
  for (const part of parts) {
    for (const raw of String(part ?? "").split(",")) {
      const segment = raw.trim();
      if (!segment) continue;
      const lower = segment.toLowerCase();
      const existingIndex = segments.findIndex((existing) => {
        const existingLower = existing.toLowerCase();
        return (
          existingLower === lower ||
          existingLower.includes(lower) ||
          lower.includes(existingLower)
        );
      });
      if (existingIndex === -1) {
        segments.push(segment);
        continue;
      }
      const existing = segments[existingIndex];
      if (segment.length > existing.length) {
        segments[existingIndex] = segment;
      }
    }
  }
  return segments.join(", ");
}
