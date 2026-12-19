"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Keyboard, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useLang } from "./LanguageProvider";
import { EASE } from "./Motion";
import { useDialogFocus } from "./useDialogFocus";

export const FOCUS_BOARD_SEARCH_EVENT = "ragatlive:focus-search";
export const OPEN_SHORTCUTS_EVENT = "ragatlive:open-shortcuts";

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest("[contenteditable='true']"));
}

export function GlobalShortcuts() {
  const router = useRouter();
  const pathname = usePathname();
  const { t, toggle } = useLang();
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const dialogRef = useDialogFocus<HTMLDivElement>(open, () => setOpen(false));

  const focusBoardSearch = useCallback(() => {
    if (pathname === "/") {
      const input = document.getElementById("board-search");
      if (input instanceof HTMLInputElement) {
        input.scrollIntoView({
          behavior: reduce ? "auto" : "smooth",
          block: "center",
        });
        input.focus({ preventScroll: true });
      }
      window.dispatchEvent(new CustomEvent(FOCUS_BOARD_SEARCH_EVENT));
      return;
    }
    router.push("/?focus=search#board");
  }, [pathname, reduce, router]);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_SHORTCUTS_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_SHORTCUTS_EVENT, onOpen);
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.isComposing) return;

      if (event.key === "Escape") {
        if (open) {
          event.preventDefault();
          setOpen(false);
          return;
        }
        const active = document.activeElement;
        if (active instanceof HTMLElement && isEditableElement(active)) {
          active.blur();
        }
        return;
      }

      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      ) {
        return;
      }

      if (isEditableElement(event.target)) return;

      const key = event.key;
      const lower = key.toLowerCase();

      if (key === "/") {
        event.preventDefault();
        setOpen(false);
        focusBoardSearch();
        return;
      }

      if (key === "?") {
        event.preventDefault();
        setOpen((prev) => !prev);
        return;
      }

      if (lower === "n") {
        event.preventDefault();
        setOpen(false);
        if (pathname !== "/request") {
          router.push("/request");
        } else {
          const firstField = document.querySelector<HTMLElement>(
            "main input, main select, main button",
          );
          firstField?.focus();
        }
        return;
      }

      if (lower === "d") {
        event.preventDefault();
        setOpen(false);
        if (pathname !== "/donor") router.push("/donor");
        return;
      }

      if (lower === "h") {
        event.preventDefault();
        setOpen(false);
        if (pathname !== "/") {
          router.push("/");
        } else {
          window.scrollTo({
            top: 0,
            behavior: reduce ? "auto" : "smooth",
          });
        }
        return;
      }

      if (lower === "w") {
        event.preventDefault();
        setOpen(false);
        if (pathname !== "/bots") router.push("/bots");
        return;
      }

      if (lower === "l") {
        event.preventDefault();
        toggle();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [focusBoardSearch, open, pathname, reduce, router, toggle]);

  const rows = [
    { keycap: "n", label: t.shortcuts.itemNewRequest },
    { keycap: "/", label: t.shortcuts.itemSearch },
    { keycap: "d", label: t.shortcuts.itemDonor },
    { keycap: "h", label: t.shortcuts.itemHome },
    { keycap: "w", label: t.shortcuts.itemWhatsapp },
    { keycap: "l", label: t.shortcuts.itemLanguage },
    { keycap: "?", label: t.shortcuts.itemHelp },
    { keycap: "Esc", label: t.shortcuts.itemEscape },
  ];

  return (
    <AnimatePresence>
      {open && (
        <div
          ref={dialogRef}
          tabIndex={-1}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 outline-none"
          role="dialog"
          aria-modal="true"
          aria-labelledby="shortcuts-dialog-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: EASE }}
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
          />

          <motion.div
            initial={
              reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reduce ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }
            }
            transition={{ duration: 0.18, ease: EASE }}
            className="relative z-10 w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blush text-blood">
                  <Keyboard className="h-4 w-4" aria-hidden />
                </span>
                <div>
                  <h2
                    id="shortcuts-dialog-title"
                    className="font-display text-lg font-bold text-ink"
                  >
                    {t.shortcuts.title}
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-soft">
                    {t.shortcuts.subtitle}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t.shortcuts.close}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-paper hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <ul className="mt-5 divide-y divide-line border-y border-line">
              {rows.map((row) => (
                <li
                  key={row.keycap}
                  className="flex items-center justify-between gap-4 py-2.5 text-sm"
                >
                  <span className="text-ink">{row.label}</span>
                  <kbd className="inline-flex min-w-7 items-center justify-center rounded-md border border-line bg-paper px-2 py-0.5 font-mono text-xs font-semibold text-ink">
                    {row.keycap}
                  </kbd>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
