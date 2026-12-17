export interface AdminFailedAlertItem {
  requestId: string;
  shortCode: string | null;
  requestStatus: string | null;
  channel?: "WHATSAPP" | "TELEGRAM" | "DISCORD" | "SMS" | "VOICE";
  errorMessage: string | null;
  deliveryStatus: string | null;
  createdAt: string;
}

export const UNKNOWN_ERROR_KEY = "__unknown__";

export function normalizeAlertError(
  deliveryError: string | null,
  error: string | null,
): string | null {
  const raw = (deliveryError ?? error ?? "").trim();
  return raw.length > 0 ? raw : null;
}

export interface ErrorTypeOption {
  value: string;
  label: string;
  count: number;
}

/**
 * Group failed alerts by specific error message, ordered by highest frequency
 * first so recurring delivery issues surface at the top of the filter dropdown.
 */
export function extractAlertErrorTypes(
  rows: AdminFailedAlertItem[],
): ErrorTypeOption[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const key = row.errorMessage ?? UNKNOWN_ERROR_KEY;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .map(([value, count]) => ({
      value,
      label: value === UNKNOWN_ERROR_KEY ? "No error message recorded" : value,
      count,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function filterAlertsByError(
  rows: AdminFailedAlertItem[],
  selectedError: string,
): AdminFailedAlertItem[] {
  if (!selectedError || selectedError === "ALL") return rows;
  if (selectedError === UNKNOWN_ERROR_KEY) {
    return rows.filter((row) => row.errorMessage === null);
  }
  return rows.filter((row) => row.errorMessage === selectedError);
}
