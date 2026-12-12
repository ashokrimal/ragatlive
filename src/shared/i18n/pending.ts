import type { Lang } from "./languages";
import { LANGUAGES } from "./languages";
import { localeSources } from "./locales";

function flattenKeys(value: unknown, prefix = ""): string[] {
  if (value === null || typeof value !== "object") return [prefix];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    flattenKeys(child, prefix ? `${prefix}.${key}` : key),
  );
}

/** Keys present in English but not yet present in this language file. */
export function pendingTranslationKeys(lang: Lang): string[] {
  if (lang === "en") return [];
  const expected = flattenKeys(localeSources.en);
  const actual = new Set(flattenKeys(localeSources[lang]));
  return expected.filter((key) => !actual.has(key)).sort();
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
