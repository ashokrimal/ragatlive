"use client";

import { CheckCircle2, Clock3, Radio, XCircle } from "lucide-react";
import { cn } from "@/shared/utils";
import type { RequestStatus, Urgency } from "@/shared/types";
import { useLang } from "./LanguageProvider";

const STATUS_STYLES: Record<RequestStatus, string> = {
  ACTIVE: "bg-blood-soft text-blood border-blood/20",
  FULFILLED: "bg-safe-soft text-safe border-safe/20",
  EXPIRED: "bg-paper text-ink-soft border-line",
  CANCELLED: "bg-paper text-ink-soft border-line",
};

const STATUS_KEYS: Record<
  RequestStatus,
  "statusActive" | "statusFulfilled" | "statusExpired" | "statusCancelled"
> = {
  ACTIVE: "statusActive",
  FULFILLED: "statusFulfilled",
  EXPIRED: "statusExpired",
  CANCELLED: "statusCancelled",
};

const URGENCY_STYLES: Record<Urgency, string> = {
  CRITICAL: "text-blood",
  URGENT: "text-urgent",
  NORMAL: "text-ink-soft",
};

const URGENCY_KEYS: Record<
  Urgency,
  "urgencyCritical" | "urgencyUrgent" | "urgencyNormal"
> = {
  CRITICAL: "urgencyCritical",
  URGENT: "urgencyUrgent",
  NORMAL: "urgencyNormal",
};

export function StatusPill({
  status,
  tone = "default",
  className,
}: {
  status: RequestStatus;
  tone?: "default" | "onDark";
  className?: string;
}) {
  const { t } = useLang();

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-semibold",
        tone === "onDark"
          ? "border-white/35 bg-black/20 text-white"
          : STATUS_STYLES[status],
        className,
      )}
    >
      {status === "ACTIVE" && <Radio className="h-3 w-3" aria-hidden />}
      {status === "FULFILLED" && <CheckCircle2 className="h-3 w-3" aria-hidden />}
      {status === "EXPIRED" && <Clock3 className="h-3 w-3" aria-hidden />}
      {status === "CANCELLED" && <XCircle className="h-3 w-3" aria-hidden />}
      {t.card[STATUS_KEYS[status]]}
    </span>
  );
}

export function UrgencyPill({
  urgency,
  tone = "default",
  className,
}: {
  urgency: Urgency;
  tone?: "default" | "onDark";
  className?: string;
}) {
  const { t } = useLang();

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center whitespace-nowrap text-xs font-semibold",
        tone === "onDark"
          ? "rounded-md border border-white/30 bg-black/20 px-2 py-0.5 text-white"
          : URGENCY_STYLES[urgency],
        className,
      )}
    >
      {t.card[URGENCY_KEYS[urgency]]}
    </span>
  );
}
