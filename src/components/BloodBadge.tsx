import { cn } from "@/lib/utils";
import type { BloodGroup } from "@/lib/types";

export function BloodBadge({
  group,
  muted = false,
  size = "md",
}: {
  group: BloodGroup | string;
  muted?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-xl border font-extrabold tracking-tight tabular",
        size === "sm" && "h-9 w-11 text-[13px]",
        size === "md" && "h-12 w-14 text-lg",
        size === "lg" && "h-16 w-20 text-2xl",
        muted
          ? "border-slate-200 bg-slate-50 text-slate-400"
          : "border-red-100 bg-blood-soft text-blood",
      )}
      aria-label={`Blood group ${group}`}
    >
      {group}
    </span>
  );
}
