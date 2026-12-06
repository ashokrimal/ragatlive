"use client";

import { Languages } from "lucide-react";
import { useLang } from "./LanguageProvider";

/**
 * The way into Nepali. Labelled with the language it switches *to*, so the
 * button is readable to someone who does not read the page's current language.
 */
export function LanguageToggle({ className = "" }: { className?: string }) {
  const { lang, t, toggle } = useLang();

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={t.common.languageLabel}
      title={t.common.languageLabel}
      className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2 text-[12px] font-semibold text-slate-600 transition hover:border-slate-300 hover:text-ink sm:px-2.5 ${className}`}
    >
      <Languages className="hidden h-3.5 w-3.5 sm:block" aria-hidden />
      {t.common.language}
    </button>
  );
}
