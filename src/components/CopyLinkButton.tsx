"use client";

import { Copy, Check } from "lucide-react";
import { useState } from "react";

export function CopyLinkButton({ url }: { url: string }) {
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
      className="btn min-h-10 border border-slate-200 bg-paper px-4 text-[13px] text-ink hover:border-slate-300 hover:bg-white"
      aria-label="Copy link"
    >
      {copied ? (
        <Check className="h-4 w-4 text-blood" />
      ) : (
        <Copy className="h-4 w-4 text-blood" />
      )}
      {copied ? "Copied" : "Copy link"}
    </button>
  );
}
