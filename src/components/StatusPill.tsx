"use client";

import { cn } from "@/lib/utils";
import type { RequestStatus, Urgency } from "@/lib/types";
import { useLang } from "./LanguageProvider";

const STATUS_STYLES: Record<RequestStatus, string> = {
  ACTIVE: "bg-blood-soft text-blood border-red-200",
  FULFILLED: "bg-safe-soft text-safe border-green-200",
  EXPIRED: "bg-slate-100 text-slate-500 border-slate-200",
  CANCELLED: "bg-slate-100 text-slate-500 border-slate-200",
};

const STATUS_KEYS: Record<RequestStatus, "statusActive" | "statusFulfilled" | "statusExpired" | "statusCancelled"> = {
  ACTIVE: "statusActive",
  FULFILLED: "statusFulfilled",
  EXPIRED: "statusExpired",
  CANCELLED: "statusCancelled",
};

const URGENCY_STYLES: Record<Urgency, string> = {
  CRITICAL: "bg-blood text-white",
  URGENT: "bg-amber-100 text-amber-800",
  NORMAL: "bg-slate-100 text-slate-600",
};

const URGENCY_KEYS: Record<Urgency, "urgencyCritical" | "urgencyUrgent" | "urgencyNormal"> = {
  CRITICAL: "urgencyCritical",
  URGENT: "urgencyUrgent",
  NORMAL: "urgencyNormal",
};

export function StatusPill({
  status,
  className,
}: {
  status: RequestStatus;
  className?: string;
}) {
  const { t } = useLang();

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.09em]",
        STATUS_STYLES[status],
        className,
      )}
    >
      {status === "ACTIVE" && <span className="live-dot" />}
      {t.card[STATUS_KEYS[status]]}
    </span>
  );
}

export function UrgencyPill({
  urgency,
  className,
}: {
  urgency: Urgency;
  className?: string;
}) {
  const { t } = useLang();

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em]",
        URGENCY_STYLES[urgency],
        className,
      )}
    >
      {t.card[URGENCY_KEYS[urgency]]}
    </span>
  );
}
