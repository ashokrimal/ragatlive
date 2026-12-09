/**
 * The list of languages the interface can show.
 *
 * This file is the single source of truth. To add a language:
 * 1. Add one entry here (code, English label, native label, direction).
 * 2. Add a dictionary file in `./locales/` and register it in
 *    `./locales/index.ts`.
 *
 * See `docs/adding-a-language.md` for the full checklist.
 */
export interface LanguageMeta {
  /** BCP 47 primary tag, e.g. "en", "ne", "hi". Lowercase. */
  code: string;
  /** Name in English, used in docs and admin lists. */
  label: string;
  /** Name in the language itself, shown in the picker. */
  nativeLabel: string;
  /** Text direction. Use "rtl" for Arabic, Hebrew, Urdu and similar. */
  dir: "ltr" | "rtl";
}

export const LANGUAGES = [
  { code: "en", label: "English", nativeLabel: "English", dir: "ltr" },
  { code: "ne", label: "Nepali", nativeLabel: "नेपाली", dir: "ltr" },
] as const satisfies readonly LanguageMeta[];

/** Every language code that has a dictionary. Derived from `LANGUAGES`. */
export type Lang = (typeof LANGUAGES)[number]["code"];

/** Language used on the server and before the reader picks one. */
export const DEFAULT_LANG: Lang = "en";

export function isLang(value: string): value is Lang {
  return LANGUAGES.some((language) => language.code === value);
}

export function languageByCode(code: string): LanguageMeta | undefined {
  return LANGUAGES.find((language) => language.code === code);
}

/** Codes in picker order. */
export const LANG_CODES: readonly Lang[] = LANGUAGES.map(
  (language) => language.code,
);
