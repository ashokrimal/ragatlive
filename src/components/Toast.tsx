"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/shared/utils";
import { EASE } from "./Motion";

export type ToastVariant = "success" | "info" | "error";

export interface ToastInput {
  title: string;
  description?: string;
  variant?: ToastVariant;
  durationMs?: number;
}

interface ToastItem extends Required<Pick<ToastInput, "title" | "variant">> {
  id: string;
  description?: string;
}

interface ToastContextValue {
  showToast: (toast: ToastInput) => string;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => "",
  dismissToast: () => {},
});

const DEFAULT_DURATION_MS = 5000;

const VARIANT_STYLES: Record<
  ToastVariant,
  { border: string; iconWrap: string; icon: typeof CheckCircle2 }
> = {
  success: {
    border: "border-safe/25",
    iconWrap: "bg-safe-soft text-safe",
    icon: CheckCircle2,
  },
  info: {
    border: "border-line",
    iconWrap: "bg-blush text-blood",
    icon: Info,
  },
  error: {
    border: "border-blood/25",
    iconWrap: "bg-blush text-blood",
    icon: AlertCircle,
  },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const reduce = useReducedMotion();

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    ({
      title,
      description,
      variant = "success",
      durationMs = DEFAULT_DURATION_MS,
    }: ToastInput) => {
      const id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);

      if (durationMs > 0) {
        const timer = setTimeout(() => {
          timersRef.current.delete(id);
          setToasts((prev) => prev.filter((item) => item.id !== id));
        }, durationMs);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    };
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({ showToast, dismissToast }),
    [showToast, dismissToast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed inset-x-4 top-20 z-50 flex flex-col items-center gap-2.5 sm:inset-x-auto sm:right-6 sm:w-full sm:max-w-sm sm:items-end"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const style = VARIANT_STYLES[toast.variant];
            const Icon = style.icon;
            return (
              <motion.div
                key={toast.id}
                role="status"
                layout
                initial={
                  reduce
                    ? { opacity: 0 }
                    : { opacity: 0, y: -12, scale: 0.96 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  reduce
                    ? { opacity: 0 }
                    : { opacity: 0, y: -8, scale: 0.97 }
                }
                transition={{ duration: 0.24, ease: EASE }}
                className={cn(
                  "pointer-events-auto flex w-full items-start gap-3 rounded-xl border bg-white/95 p-3.5 shadow-[0_18px_40px_-24px_rgba(28,18,20,0.45)] backdrop-blur-md",
                  style.border,
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg",
                    style.iconWrap,
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-bold leading-snug text-ink">
                    {toast.title}
                  </p>
                  {toast.description && (
                    <p className="mt-0.5 text-[12px] leading-relaxed text-ink-soft">
                      {toast.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-ink-soft transition hover:bg-paper hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                  <span className="sr-only">Dismiss notification</span>
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}
