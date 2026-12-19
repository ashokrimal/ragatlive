// Offline helpers for the live board (#595).
//
// Only public board data is cached. Contact numbers are never stored here:
// the board already shows public request fields, and the cache mirrors that.

export const OFFLINE_BOARD_KEY = "ragatlive.offlineBoard.v1";
export const OFFLINE_REQUEST_QUEUE_KEY = "ragatlive.offlineRequestQueue.v1";

export interface OfflineBoardSnapshot {
  requests: unknown[];
  stats: unknown;
  total: number;
  savedAt: string;
}

export interface QueuedOfflineRequest {
  id: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export function loadOfflineBoard(): OfflineBoardSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(OFFLINE_BOARD_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfflineBoardSnapshot;
    if (!parsed || !Array.isArray(parsed.requests)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveOfflineBoard(snapshot: Omit<OfflineBoardSnapshot, "savedAt">) {
  if (typeof window === "undefined") return;
  try {
    const value: OfflineBoardSnapshot = {
      ...snapshot,
      savedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(OFFLINE_BOARD_KEY, JSON.stringify(value));
  } catch {
    // Storage can be full or blocked; ignore.
  }
}

export function loadOfflineQueue(): QueuedOfflineRequest[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_REQUEST_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedOfflineRequest[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(queue: QueuedOfflineRequest[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      OFFLINE_REQUEST_QUEUE_KEY,
      JSON.stringify(queue),
    );
  } catch {
    // Ignore storage errors.
  }
}

export function enqueueOfflineRequest(payload: Record<string, unknown>) {
  const queue = loadOfflineQueue();
  queue.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    payload,
    createdAt: new Date().toISOString(),
  });
  saveOfflineQueue(queue);
  return queue;
}
