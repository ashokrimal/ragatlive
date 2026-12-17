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
