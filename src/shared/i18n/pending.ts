import type { Lang } from "./languages";
import { LANGUAGES } from "./languages";
import { localeSources } from "./locales";

function flattenEntries(
  value: unknown,
  prefix = "",
): Array<[string, unknown]> {
  if (value === null || typeof value !== "object") return [[prefix, value]];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    flattenEntries(child, prefix ? `${prefix}.${key}` : key),
  );
}

function flattenStrings(value: unknown): Map<string, string> {
  const entries = new Map<string, string>();
  for (const [key, child] of flattenEntries(value)) {
    if (typeof child === "string") entries.set(key, child);
  }
  return entries;
}

/** Keys present in English but missing or empty in this language file. */
export function pendingTranslationKeys(lang: Lang): string[] {
  if (lang === "en") return [];
  const english = flattenStrings(localeSources.en);
  const translated = flattenStrings(localeSources[lang]);
  return [...english]
    .filter(([key]) => !translated.get(key)?.trim())
    .map(([key]) => key)
    .sort();
}

/** Every language with work left, in picker order. */
export function pendingTranslations(): Array<{
  lang: Lang;
  label: string;
  keys: string[];
}> {
  return LANGUAGES.filter((language) => language.code !== "en").map(
    (language) => ({
      lang: language.code,
      label: language.label,
      keys: pendingTranslationKeys(language.code),
    }),
  );
}
