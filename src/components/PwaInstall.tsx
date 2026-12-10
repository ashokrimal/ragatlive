"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

const DISMISS_KEY = "ragatlive:install-dismissed";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Two jobs:
 *  1. Register /sw.js so the app is installable and has an offline fallback.
 *  2. Show a small "Install app" button while the browser offers a prompt.
 *
 * The button is the only UI; everything else stays out of the way.
 */
export function PwaInstall() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      const register = () =>
        navigator.serviceWorker.register("/sw.js").catch((error) => {
          console.warn("[ragatlive] service worker registration failed", error);
        });
      if (document.readyState === "complete") register();
      else window.addEventListener("load", register, { once: true });
    }

    const dismissed = window.localStorage.getItem(DISMISS_KEY) === "1";
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
      if (!dismissed && !standalone) setHidden(false);
    };
    const onInstalled = () => {
      setPromptEvent(null);
      setHidden(true);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (hidden || !promptEvent) return null;

  const install = async () => {
    setHidden(true);
    await promptEvent.prompt();
    await promptEvent.userChoice.catch(() => undefined);
    setPromptEvent(null);
  };

  const dismiss = () => {
    setHidden(true);
    window.localStorage.setItem(DISMISS_KEY, "1");
  };

  return (
    <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-[calc(1rem+env(safe-area-inset-left))] z-50 flex items-center gap-1 rounded-full border border-line bg-white/95 p-1 shadow-lg backdrop-blur">
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold text-ink hover:text-blood"
      >
        <Download className="h-4 w-4 text-blood" />
        Install app
      </button>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss install prompt"
        className="grid h-11 w-11 place-items-center rounded-full text-ink-soft hover:bg-paper hover:text-ink"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
