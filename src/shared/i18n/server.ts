import { cookies } from "next/headers";
import { DEFAULT_LANG, dictionaries, isLang, type Dict, type Lang } from "./ui";

export const LANG_COOKIE = "ragatlive_lang";

/** Read the interface language chosen in the browser. Defaults to English. */
export async function getServerLang(): Promise<Lang> {
  try {
    const store = await cookies();
    const value = store.get(LANG_COOKIE)?.value;
    return value && isLang(value) ? value : DEFAULT_LANG;
  } catch {
    return DEFAULT_LANG;
  }
}

export async function getServerDict(): Promise<Dict> {
  return dictionaries[await getServerLang()];
}
