"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  DEFAULT_LANG,
  LANGUAGES,
  dictionaries,
  isLang,
  languageByCode,
  type Dict,
  type Lang,
} from "@/shared/i18n";

const STORAGE_KEY = "ragatlive.lang";
const LANG_COOKIE = "ragatlive_lang";

function saveLangCookie(lang: Lang) {
  try {
    document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
  } catch {
    /* cookie blocked — the client language still applies */
  }
}

interface LanguageValue {
  lang: Lang;
  t: Dict;
  setLang: (lang: Lang) => void;
  /** Moves to the next language in `LANGUAGES`. Used by the `l` shortcut. */
  toggle: () => void;
}

const LanguageContext = createContext<LanguageValue>({
  lang: DEFAULT_LANG,
  t: dictionaries[DEFAULT_LANG],
  setLang: () => {},
  toggle: () => {},
});

/**
 * Holds the reader's language in one place so the forms, the board and the
 * assistant all switch together.
 *
 * The server renders `DEFAULT_LANG` (no cookie, no redirect — the page stays
 * cacheable and the first paint is never blocked). On the client, a stored
 * choice wins; otherwise a device whose browser language is registered starts
 * in that language. Switching does not fetch anything: every dictionary is
 * already in the bundle.
 */
export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(DEFAULT_LANG);

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      /* storage blocked in private mode — fall through to the device language */
    }
    if (stored && isLang(stored)) {
      setLangState(stored);
      saveLangCookie(stored);
      return;
    }
    const primary = window.navigator.language?.split("-")[0]?.toLowerCase();
    if (primary && isLang(primary)) {
      setLangState(primary);
      saveLangCookie(primary);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = languageByCode(lang)?.dir ?? "ltr";
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    saveLangCookie(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* the choice still applies for this visit */
    }
  }, []);

  const value = useMemo<LanguageValue>(
    () => ({
      lang,
      t: dictionaries[lang],
      setLang,
      toggle: () => {
        const index = LANGUAGES.findIndex((language) => language.code === lang);
        setLang(LANGUAGES[(index + 1) % LANGUAGES.length].code);
      },
    }),
    [lang, setLang],
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLang(): LanguageValue {
  return useContext(LanguageContext);
}
