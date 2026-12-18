export interface PosterTokenStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const POSTER_TOKEN_PREFIX = "ragatlive:poster-token:";

export function posterTokenKey(code: string): string {
  return `${POSTER_TOKEN_PREFIX}${code.trim().toUpperCase()}`;
}

/** Save the private close token for one request in this browser session. */
export function savePosterToken(
  storage: PosterTokenStorage,
  code: string,
  token: string,
): void {
  const value = token.trim();
  if (!value) return;
  try {
    storage.setItem(posterTokenKey(code), value);
  } catch {
    // Storage can be blocked in private mode; the URL token still works.
  }
}

export function loadPosterToken(
  storage: PosterTokenStorage,
  code: string,
): string | null {
  try {
    const value = storage.getItem(posterTokenKey(code));
    return value && value.trim() ? value.trim() : null;
  } catch {
    return null;
  }
}

/** Build the poster's private status URL after posting a request. */
export function posterStatusPath(
  code: string,
  token: string,
  isNew = false,
): string {
  const params = new URLSearchParams();
  if (isNew) params.set("new", "1");
  const value = token.trim();
  if (value) params.set("token", value);
  const query = params.toString();
  return `/r/${encodeURIComponent(code.trim().toUpperCase())}${query ? `?${query}` : ""}`;
}
