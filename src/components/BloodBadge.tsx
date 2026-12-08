import { cn } from "@/shared/utils";
import type { BloodGroup } from "@/shared/types";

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
          ? "border-line bg-paper text-ink-soft"
          : "border-blood/20 bg-blood-soft text-blood",
      )}
      aria-label={`Blood group ${group}`}
    >
      {group}
    </span>
  );
}
