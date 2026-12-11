"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Info, X } from "lucide-react";
import { useLang } from "./LanguageProvider";

/**
 * One short notice per browser per day: the site is usable but still in
 * development. It stays out of the way and never traps focus.
 */
const STORAGE_KEY = "ragatlive.devNotice.lastShown";

/** Survives a storage-blocked browser for the length of one page session. */
let shownThisSession = false;

function todayKey(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function DevNotice() {
  const { t } = useLang();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const today = todayKey();
    let stored: string | null = null;
    let blocked = false;
    try {
      stored = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      blocked = true;
    }
    if (stored === today) return;
    if (blocked && shownThisSession) return;

    setVisible(true);
    shownThisSession = true;
    try {
      window.localStorage.setItem(STORAGE_KEY, today);
    } catch {
      // Private mode or storage disabled: show once for this page session.
    }
  }, []);

  if (!visible) return null;

  return (
    <aside
      aria-labelledby="dev-notice-title"
      className="border-b border-line bg-white"
    >
      <div className="mx-auto flex max-w-6xl items-start gap-3 px-4 py-3 sm:px-6">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-blood" aria-hidden />
        <div className="min-w-0 flex-1 text-[12.5px] leading-relaxed">
          <p id="dev-notice-title" className="font-bold text-ink">
            {t.devNotice.title}
          </p>
          <p className="mt-0.5 text-ink-soft">{t.devNotice.body}</p>
          <Link
            className="mt-1 inline-flex min-h-11 items-center text-[12px] font-semibold text-blood underline underline-offset-4"
            href="/limitations"
          >
            {t.devNotice.limitations}
          </Link>
        </div>
        <button
          type="button"
          onClick={() => setVisible(false)}
          aria-label={t.devNotice.dismiss}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-paper hover:text-ink"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </aside>
  );
}
