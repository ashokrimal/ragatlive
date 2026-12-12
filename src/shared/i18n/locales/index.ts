import type { Lang } from "../languages";
import { en, type Dict, type PartialDict } from "./en";
import { ne } from "./ne";

export type { Dict, PartialDict };

/** Raw files. A language file may omit keys that are not translated yet. */
export const localeSources: Record<Lang, PartialDict> = { en, ne };

function merge(base: unknown, override: unknown): unknown {
  if (override === undefined || override === null) return base;
  if (typeof override === "string") {
    return override.trim() ? override : base;
  }
  if (Array.isArray(base) || Array.isArray(override)) {
    return Array.isArray(override) && override.length > 0 ? override : base;
  }
  if (
    typeof base === "object" &&
    base !== null &&
    typeof override === "object"
  ) {
    const result: Record<string, unknown> = { ...base };
    for (const [key, value] of Object.entries(override)) {
      result[key] = merge((base as Record<string, unknown>)[key], value);
    }
    return result;
  }
  return override;
}

/** Fill every missing key from English. */
export function completeDictionary(source: PartialDict): Dict {
  return merge(en, source) as Dict;
}

/**
 * One entry per language in `LANGUAGES`. Add the import and the entry when
 * you add a language. Missing keys fall back to English.
 */
export const dictionaries: Record<Lang, Dict> = {
  en,
  ne: completeDictionary(ne),
};
