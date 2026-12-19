"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

const STORAGE_KEY = "ragatlive.a11y";

export interface A11yPrefs {
  reduceMotion: boolean;
  highContrast: boolean;
  largeText: boolean;
}

const DEFAULT_PREFS: A11yPrefs = {
  reduceMotion: false,
  highContrast: false,
  largeText: false,
};

interface A11yValue {
  prefs: A11yPrefs;
  setPref: <K extends keyof A11yPrefs>(key: K, value: A11yPrefs[K]) => void;
}

const A11yContext = createContext<A11yValue>({
  prefs: DEFAULT_PREFS,
  setPref: () => {},
});

export function AccessibilityProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [prefs, setPrefs] = useState<A11yPrefs>(DEFAULT_PREFS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      /* storage blocked — keep defaults */
    }
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as Partial<A11yPrefs>;
        setPrefs({ ...DEFAULT_PREFS, ...parsed });
      } catch {
        /* ignore bad data */
      }
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    // Do not write defaults over the saved choice before the read above runs.
    if (!loaded) return;
    const root = document.documentElement;
    root.classList.toggle("reduce-motion", prefs.reduceMotion);
    root.classList.toggle("high-contrast", prefs.highContrast);
    root.classList.toggle("large-text", prefs.largeText);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      /* ignore */
    }
  }, [loaded, prefs]);

  const setPref = useCallback(
    <K extends keyof A11yPrefs>(key: K, value: A11yPrefs[K]) => {
      setPrefs((previous) => ({ ...previous, [key]: value }));
    },
    [],
  );

  const value = useMemo<A11yValue>(() => ({ prefs, setPref }), [prefs, setPref]);

  return (
    <A11yContext.Provider value={value}>{children}</A11yContext.Provider>
  );
}

export function useA11y(): A11yValue {
  return useContext(A11yContext);
}
