import Link from "next/link";
import { Droplet } from "lucide-react";
import { cn } from "@/shared/utils";

export function Logo({
  variant = "dark",
  className,
  hideTextOnSmall = false,
}: {
  variant?: "dark" | "light";
  className?: string;
  hideTextOnSmall?: boolean;
}) {
  return (
    <Link
      href="/"
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap",
        className,
      )}
      aria-label="RagatLive home"
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blood text-white">
        <Droplet className="h-4 w-4" strokeWidth={2.4} fill="currentColor" />
      </span>
      <span
        className={cn(
          "font-display text-[1.125rem] font-bold tracking-tight whitespace-nowrap",
          variant === "light" ? "text-white" : "text-ink",
          hideTextOnSmall && "hidden min-[360px]:inline",
        )}
      >
        Ragat<span className="text-blood">Live</span>
      </span>
    </Link>
  );
}
