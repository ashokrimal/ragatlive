/**
 * Kept for existing imports. The language list and the `Lang` type now live in
 * `./languages.ts`, which is the single source of truth.
 */
export type { Lang } from "./languages";
export {
  DEFAULT_LANG,
  LANGUAGES,
  LANG_CODES,
  isLang,
  languageByCode,
  type LanguageMeta,
} from "./languages";
