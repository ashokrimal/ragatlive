"use client";

import { Languages } from "lucide-react";
import { LANGUAGES, isLang } from "@/shared/i18n";
import { useLang } from "./LanguageProvider";

/**
 * Language picker. It lists every language in `LANGUAGES`, so adding a
 * language to the registry is enough for it to appear here.
 */
export function LanguageToggle({ className = "" }: { className?: string }) {
  const { lang, setLang, t } = useLang();

  return (
    <label
      className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-white px-3 text-xs font-semibold text-ink-soft transition-colors hover:border-ink/30 hover:text-ink ${className}`}
    >
      <Languages className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span className="sr-only">{t.common.languageLabel}</span>
      <select
        value={lang}
        onChange={(event) => {
          if (isLang(event.target.value)) setLang(event.target.value);
        }}
        aria-label={t.common.languageLabel}
        title={t.common.languageLabel}
        className="min-h-11 cursor-pointer appearance-none bg-transparent pr-1 text-xs font-semibold text-ink-soft focus:outline-none"
      >
        {LANGUAGES.map((language) => (
          <option key={language.code} value={language.code}>
            {language.nativeLabel}
          </option>
        ))}
      </select>
    </label>
  );
}
