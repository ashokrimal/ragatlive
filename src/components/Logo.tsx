import Link from "next/link";
import { Droplet } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({
  variant = "dark",
  className,
}: {
  variant?: "dark" | "light";
  className?: string;
}) {
  return (
    <Link
      href="/"
      className={cn("group inline-flex items-center gap-2.5", className)}
      aria-label="RagatLive home"
    >
      <span className="relative grid h-9 w-9 place-items-center rounded-xl bg-blood text-white shadow-[0_8px_18px_-10px_rgba(220,38,38,0.9)]">
        <Droplet className="h-[18px] w-[18px]" strokeWidth={2.4} fill="currentColor" />
        <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border-2 border-white bg-safe" />
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "text-[1.05rem] font-bold tracking-tight",
            variant === "light" ? "text-white" : "text-ink",
          )}
        >
          Ragat<span className="text-blood">Live</span>
        </span>
        <span
          className={cn(
            "nepali mt-0.5 text-[10px] font-medium tracking-wide",
            variant === "light" ? "text-white/60" : "text-slate-500",
          )}
        >
          रक्त जीवन
        </span>
      </span>
    </Link>
  );
}
