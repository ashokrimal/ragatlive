/** Local form drafts for slow or interrupted connections. */

export const DRAFT_TTL_MS = 24 * 60 * 60 * 1000;

export const DRAFT_KEYS = {
  request: "ragatlive:draft:request:v1",
  donor: "ragatlive:draft:donor:v1",
} as const;

export type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

interface DraftEnvelope<T> {
  version: 1;
  savedAt: number;
  data: T;
}

export function saveFormDraft<T>(
  storage: DraftStorage,
  key: string,
  data: T,
  now: number = Date.now(),
): void {
  try {
    const envelope: DraftEnvelope<T> = { version: 1, savedAt: now, data };
    storage.setItem(key, JSON.stringify(envelope));
  } catch {
    /* storage full or blocked: keep using the form without a draft */
  }
}

export function loadFormDraft<T>(
  storage: DraftStorage,
  key: string,
  now: number = Date.now(),
  maxAgeMs: number = DRAFT_TTL_MS,
): { data: T; savedAt: number } | null {
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DraftEnvelope<T>>;
    if (
      !parsed ||
      parsed.version !== 1 ||
      typeof parsed.savedAt !== "number" ||
      !Number.isFinite(parsed.savedAt) ||
      now - parsed.savedAt > maxAgeMs ||
      parsed.savedAt > now + 60_000
    ) {
      storage.removeItem(key);
      return null;
    }
    return { data: parsed.data as T, savedAt: parsed.savedAt };
  } catch {
    try {
      storage.removeItem(key);
    } catch {
      /* ignore */
    }
    return null;
  }
}

export function clearFormDraft(storage: DraftStorage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/**
 * Copy only known fields from untrusted draft data. Strings are trimmed and
 * capped, numbers must be finite, and booleans stay booleans.
 */
export function pickDraftFields<T extends Record<string, unknown>>(
  raw: unknown,
  allowed: readonly string[],
  maxStringLength = 500,
): Partial<T> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const source = raw as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const key of allowed) {
    const value = source[key];
    if (typeof value === "string") {
      result[key] = value.slice(0, maxStringLength);
    } else if (typeof value === "boolean") {
      result[key] = value;
    } else if (typeof value === "number" && Number.isFinite(value)) {
      result[key] = value;
    }
  }
  return result as Partial<T>;
}
