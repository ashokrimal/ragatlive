"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { dictionaries, type Dict, type Lang } from "@/shared/i18n";

const STORAGE_KEY = "ragatlive.lang";

interface LanguageValue {
  lang: Lang;
  t: Dict;
  setLang: (lang: Lang) => void;
  toggle: () => void;
}

const LanguageContext = createContext<LanguageValue>({
  lang: "en",
  t: dictionaries.en,
  setLang: () => {},
  toggle: () => {},
});

/**
 * Holds the reader's language in one place so the forms, the board and the
 * assistant all switch together.
 *
 * The server renders English (no cookie, no redirect — the page stays cacheable
 * and the first paint is never blocked). On the client, a stored choice wins;
 * otherwise a device that is set to Nepali starts in Nepali. Switching does not
 * fetch anything: both dictionaries are already in the bundle.
 */
export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      /* storage blocked in private mode — fall through to the device language */
    }
    if (stored === "en" || stored === "ne") {
      setLangState(stored);
      return;
    }
    if (window.navigator.language?.toLowerCase().startsWith("ne")) {
      setLangState("ne");
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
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
      toggle: () => setLang(lang === "en" ? "ne" : "en"),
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
