import type { Lang } from "../languages";
import { en, type Dict } from "./en";
import { ne } from "./ne";

export type { Dict };

/**
 * One entry per language in `LANGUAGES`. Add the import and the entry when
 * you add a language; the key-parity test fails until both exist.
 */
export const dictionaries: Record<Lang, Dict> = { en, ne };
