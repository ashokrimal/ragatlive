"use client";

import { useState } from "react";

export function CopyShareLink({ code, label }: { code: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-outline min-h-11 px-3 text-[12px]"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(`${window.location.origin}/r/${code}`);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? "Copied" : label}
    </button>
  );
}
