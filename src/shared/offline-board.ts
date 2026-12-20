// Offline helpers for the live board (#595) and request retry queue (#717).
//
// Only public board data is cached. Contact numbers are never stored here:
// the board already shows public request fields, and the cache mirrors that.

export const OFFLINE_BOARD_KEY = "ragatlive.offlineBoard.v1";
export const OFFLINE_REQUEST_QUEUE_KEY = "ragatlive.offlineRequestQueue.v1";
export const OFFLINE_QUEUE_EVENT = "ragatlive:offline-queue-changed";
export const OFFLINE_REQUEST_TTL_MS = 24 * 60 * 60 * 1000;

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

export interface OfflineQueueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface OfflineSentRequest {
  id: string;
  shortCode: string;
  closeToken?: string;
}

export interface OfflineRejectedRequest {
  id: string;
  status: number;
  error?: string;
}

export interface OfflineFlushResult {
  sent: OfflineSentRequest[];
  rejected: OfflineRejectedRequest[];
  expired: number;
  remaining: number;
}

export interface OfflineFlushOptions {
  storage?: OfflineQueueStorage | null;
  fetchImpl?: typeof fetch;
  endpoint?: string;
  now?: number;
}

function browserStorage(): OfflineQueueStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function resolveStorage(storage?: OfflineQueueStorage | null) {
  return storage === undefined ? browserStorage() : storage;
}

export function notifyOfflineQueueChanged(): void {
  if (typeof window === "undefined" || typeof window.dispatchEvent !== "function") {
    return;
  }
  window.dispatchEvent(new Event(OFFLINE_QUEUE_EVENT));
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

function readOfflineQueue(
  storage: OfflineQueueStorage | null,
  now = Date.now(),
): { queue: QueuedOfflineRequest[]; expired: number } {
  if (!storage) return { queue: [], expired: 0 };
  try {
    const raw = storage.getItem(OFFLINE_REQUEST_QUEUE_KEY);
    if (!raw) return { queue: [], expired: 0 };
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { queue: [], expired: 0 };
    const queue: QueuedOfflineRequest[] = [];
    let expired = 0;
    for (const item of parsed) {
      if (
        !item ||
        typeof item !== "object" ||
        typeof item.id !== "string" ||
        typeof item.createdAt !== "string" ||
        !item.payload ||
        typeof item.payload !== "object"
      ) {
        expired += 1;
        continue;
      }
      const createdAt = Date.parse(item.createdAt);
      if (!Number.isFinite(createdAt) || now - createdAt > OFFLINE_REQUEST_TTL_MS) {
        expired += 1;
        continue;
      }
      queue.push(item as QueuedOfflineRequest);
    }
    return { queue, expired };
  } catch {
    return { queue: [], expired: 0 };
  }
}

export function loadOfflineQueue(
  storage?: OfflineQueueStorage | null,
  now = Date.now(),
): QueuedOfflineRequest[] {
  return readOfflineQueue(resolveStorage(storage), now).queue;
}

export function saveOfflineQueue(
  queue: QueuedOfflineRequest[],
  storage?: OfflineQueueStorage | null,
) {
  const target = resolveStorage(storage);
  if (!target) return;
  try {
    target.setItem(OFFLINE_REQUEST_QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // Ignore storage errors.
  }
}

function payloadKey(payload: Record<string, unknown>): string {
  return JSON.stringify(payload);
}

export function enqueueOfflineRequest(
  payload: Record<string, unknown>,
  storage?: OfflineQueueStorage | null,
) {
  const queue = loadOfflineQueue(storage);
  const key = payloadKey(payload);
  if (queue.some((item) => payloadKey(item.payload) === key)) {
    return queue;
  }
  queue.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    payload,
    createdAt: new Date().toISOString(),
  });
  saveOfflineQueue(queue, storage);
  notifyOfflineQueueChanged();
  return queue;
}

/** Remove queued copies of a payload after a manual submit succeeds. */
export function removeOfflineRequestsByPayload(
  payload: Record<string, unknown>,
  storage?: OfflineQueueStorage | null,
) {
  const queue = loadOfflineQueue(storage);
  const key = payloadKey(payload);
  const remaining = queue.filter((item) => payloadKey(item.payload) !== key);
  if (remaining.length !== queue.length) {
    saveOfflineQueue(remaining, storage);
    notifyOfflineQueueChanged();
  }
  return remaining;
}

function removeOfflineRequestById(
  id: string,
  storage?: OfflineQueueStorage | null,
) {
  const queue = loadOfflineQueue(storage);
  const remaining = queue.filter((item) => item.id !== id);
  if (remaining.length !== queue.length) {
    saveOfflineQueue(remaining, storage);
  }
  return remaining;
}

async function runFlush(options: OfflineFlushOptions): Promise<OfflineFlushResult> {
  const storage = resolveStorage(options.storage);
  const fetchImpl = options.fetchImpl ?? fetch;
  const endpoint = options.endpoint ?? "/api/requests";
  const sent: OfflineSentRequest[] = [];
  const rejected: OfflineRejectedRequest[] = [];
  const state = readOfflineQueue(storage, options.now);
  const queue = state.queue;
  const expired = state.expired;
  if (expired > 0) saveOfflineQueue(queue, storage);

  for (const item of queue) {
    let response: Response;
    try {
      response = await fetchImpl(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item.payload),
      });
    } catch {
      // Network failure: keep this item and the rest for the next retry.
      return {
        sent,
        rejected,
        expired,
        remaining: loadOfflineQueue(storage, options.now).length,
      };
    }

    let data: {
      request?: { shortCode?: string };
      closeToken?: string;
      error?: string;
    } = {};
    try {
      data = (await response.json()) as typeof data;
    } catch {
      // Ignore a non-JSON error body.
    }

    const shortCode = data.request?.shortCode?.trim();
    if (response.ok && shortCode) {
      sent.push({
        id: item.id,
        shortCode,
        closeToken: data.closeToken,
      });
      removeOfflineRequestById(item.id, storage);
      continue;
    }

    if (response.status === 429 || response.status >= 500) {
      // Retryable failure: keep this item and stop to keep request order.
      return {
        sent,
        rejected,
        expired,
        remaining: loadOfflineQueue(storage, options.now).length,
      };
    }

    // Rejected request (for example a validation error): drop it instead of
    // retrying forever, and continue with the rest of the queue.
    rejected.push({ id: item.id, status: response.status, error: data.error });
    removeOfflineRequestById(item.id, storage);
  }

  return {
    sent,
    rejected,
    expired,
    remaining: loadOfflineQueue(storage, options.now).length,
  };
}

let activeFlush: Promise<OfflineFlushResult> | null = null;

/**
 * Send queued requests one at a time. Concurrent calls share the same run so a
 * request is never posted twice from two listeners in one tab.
 */
export function flushOfflineRequestQueue(
  options: OfflineFlushOptions = {},
): Promise<OfflineFlushResult> {
  if (activeFlush) return activeFlush;
  const run = runFlush(options).finally(() => {
    if (activeFlush === run) activeFlush = null;
    notifyOfflineQueueChanged();
  });
  activeFlush = run;
  return run;
}
