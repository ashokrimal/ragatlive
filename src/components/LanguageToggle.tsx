"use client";

import { Languages } from "lucide-react";
import { useLang } from "./LanguageProvider";

/**
 * The way into Nepali. Labelled with the language it switches *to*, so the
 * button is readable to someone who does not read the page's current language.
 */
export function LanguageToggle({ className = "" }: { className?: string }) {
  const { t, toggle } = useLang();

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={t.common.languageLabel}
      title={t.common.languageLabel}
      className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-white px-3 text-xs font-semibold text-ink-soft transition-colors hover:border-ink/30 hover:text-ink ${className}`}
    >
      <Languages className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span>{t.common.language}</span>
    </button>
  );
}
