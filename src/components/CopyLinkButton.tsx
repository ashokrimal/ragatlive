"use client";

import { Copy, Check } from "lucide-react";
import { useState } from "react";
import { useLang } from "@/components/LanguageProvider";

export function CopyLinkButton({ url }: { url: string }) {
  const { t } = useLang();
  const s = t.support;
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="btn min-h-11 border border-line-strong bg-paper px-4 text-[13px] text-ink hover:border-ink/30 hover:bg-white"
      aria-label={s.copyLinkAria}
    >
      {copied ? (
        <Check className="h-4 w-4 text-blood" />
      ) : (
        <Copy className="h-4 w-4 text-blood" />
      )}
      {copied ? s.linkCopied : s.copyLink}
    </button>
  );
}
