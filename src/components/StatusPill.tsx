import { cn } from "@/lib/utils";
import type { RequestStatus, Urgency } from "@/lib/types";

const STATUS_STYLES: Record<RequestStatus, string> = {
  ACTIVE: "bg-blood-soft text-blood border-red-200",
  FULFILLED: "bg-safe-soft text-safe border-green-200",
  EXPIRED: "bg-slate-100 text-slate-500 border-slate-200",
  CANCELLED: "bg-slate-100 text-slate-500 border-slate-200",
};

export function StatusPill({
  status,
  className,
}: {
  status: RequestStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.09em]",
        STATUS_STYLES[status],
        className,
      )}
    >
      {status === "ACTIVE" && <span className="live-dot" />}
      {status}
    </span>
  );
}

const URGENCY_STYLES: Record<Urgency, string> = {
  CRITICAL: "bg-blood text-white",
  URGENT: "bg-amber-100 text-amber-800",
  NORMAL: "bg-slate-100 text-slate-600",
};

export function UrgencyPill({
  urgency,
  className,
}: {
  urgency: Urgency;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em]",
        URGENCY_STYLES[urgency],
        className,
      )}
    >
      {urgency}
    </span>
  );
}
