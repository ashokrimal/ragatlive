"use client";

import { useEffect, useRef, useState } from "react";
import { Accessibility, X } from "lucide-react";
import { cn } from "@/shared/utils";
import { useLang } from "./LanguageProvider";
import { useA11y } from "./AccessibilityProvider";

export function AccessibilitySettings({
  className,
  labelClassName,
}: {
  className?: string;
  labelClassName?: string;
} = {}) {
  const { t } = useLang();
  const a = t.accessibility;
  const { prefs, setPref } = useA11y();
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (open && dialogRef.current) {
      dialogRef.current.focus();
    }
  }, [open]);

  const items: {
    key: "reduceMotion" | "highContrast" | "largeText";
    label: string;
  }[] = [
    { key: "reduceMotion", label: a.reduceMotion },
    { key: "highContrast", label: a.highContrast },
    { key: "largeText", label: a.largeText },
  ];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={a.open}
        title={a.open}
        className={cn(
          "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-white px-3 text-xs font-semibold text-ink-soft transition-colors hover:border-ink/30 hover:text-ink",
          className,
        )}
      >
        <Accessibility className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className={labelClassName}>{a.open}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40 p-4 sm:items-center"
          role="presentation"
          onClick={() => setOpen(false)}
        >
          <div
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={a.title}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-line bg-white p-5 shadow-2xl outline-none"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">{a.title}</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={a.close}
                className="grid h-11 w-11 place-items-center rounded-md text-ink-soft hover:bg-paper hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2">
              {items.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={prefs[item.key]}
                  onClick={() => setPref(item.key, !prefs[item.key])}
                  className={`flex min-h-11 w-full items-center justify-between rounded-lg border px-3 text-sm font-medium transition-colors ${
                    prefs[item.key]
                      ? "border-blood bg-blood-soft text-blood"
                      : "border-line-strong bg-white text-ink"
                  }`}
                >
                  <span>{item.label}</span>
                  <span aria-hidden className="text-xs">
                    {prefs[item.key] ? a.on : a.off}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
