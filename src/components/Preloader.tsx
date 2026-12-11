"use client";

import { useEffect, useState } from "react";
import { Droplet } from "lucide-react";
import { useReducedMotion } from "framer-motion";

import { cn } from "@/shared/utils";
import { useA11y } from "./AccessibilityProvider";

const STORAGE_KEY = "ragatlive.preloader.shown";
const HOLD_MS = 1100;
const FADE_MS = 550;

/**
 * A short branded moment on the first page load of a session. It is decorative,
 * so it stays hidden from assistive technology, never traps focus, and is
 * skipped completely when the reader asks for reduced motion.
 */
export function Preloader() {
  const reduce = useReducedMotion();
  const { prefs } = useA11y();
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    setVisible(false);
    setLeaving(false);
    if (reduce || prefs.reduceMotion) return;

    try {
      if (window.sessionStorage.getItem(STORAGE_KEY) === "1") return;
      window.sessionStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // Storage blocked: show it once for this page session.
    }

    const showFrame = window.requestAnimationFrame(() => setVisible(true));
    const leaveTimer = window.setTimeout(() => setLeaving(true), HOLD_MS);
    const hideTimer = window.setTimeout(
      () => setVisible(false),
      HOLD_MS + FADE_MS,
    );

    return () => {
      window.cancelAnimationFrame(showFrame);
      window.clearTimeout(leaveTimer);
      window.clearTimeout(hideTimer);
    };
  }, [reduce, prefs.reduceMotion]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className={cn(
        "preloader fixed inset-0 z-[100] flex items-center justify-center bg-paper transition-opacity duration-500",
        leaving && "pointer-events-none opacity-0",
      )}
    >
      <div className="hero-grid absolute inset-0 opacity-50" />
      <div className="relative flex flex-col items-center px-6 text-center">
        <div className="preloader-drop grid h-16 w-16 place-items-center rounded-2xl bg-blood text-white shadow-lg shadow-blood/20">
          <Droplet className="h-8 w-8" strokeWidth={2.4} fill="currentColor" />
        </div>
        <p className="font-display mt-5 text-2xl font-extrabold tracking-tight text-ink">
          Ragat<span className="text-blood">Live</span>
        </p>
        <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.18em] text-blood sm:text-[11px]">
          Donate • Request • Save Lives
        </p>
        <div className="preloader-track mt-6 h-1 w-44 overflow-hidden rounded-full bg-line">
          <span className="preloader-bar block h-full rounded-full bg-blood" />
        </div>
      </div>
    </div>
  );
}
