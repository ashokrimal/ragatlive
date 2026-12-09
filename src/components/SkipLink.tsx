"use client";

import { useLang } from "./LanguageProvider";

/**
 * First focusable element on every page. It is hidden until focused, then it
 * jumps to the page's `<main id="main-content" tabIndex={-1} id="main-content">`.
 */
export function SkipLink() {
  const { t } = useLang();

  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-lg focus:bg-ink focus:px-4 focus:text-sm focus:font-semibold focus:text-white focus:outline-none focus:ring-2 focus:ring-white"
    >
      {t.common.skipToContent}
    </a>
  );
}
