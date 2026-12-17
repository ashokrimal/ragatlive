"use client";

import Link from "next/link";
import { PhoneCall, ShieldAlert } from "lucide-react";

import { cn } from "@/shared/utils";
import { useLang } from "./LanguageProvider";

export function EmergencyFallbackNote({ className }: { className?: string }) {
  const { t } = useLang();
  const r = t.requestPage;
  return (
    <aside
      aria-label={r.emergencyTitle}
      className={cn(
        "rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[12px] leading-relaxed text-amber-950",
        className,
      )}
    >
      <p className="flex items-start gap-2">
        <ShieldAlert
          className="mt-0.5 h-4 w-4 shrink-0 text-blood"
          aria-hidden
        />
        <span className="font-semibold">{r.emergencyNote}</span>
      </p>
      <div className="mt-1.5 flex flex-wrap gap-x-4 pl-6">
        <a
          href="tel:102"
          className="inline-flex min-h-11 items-center gap-1 font-semibold text-ink underline underline-offset-2"
        >
          <PhoneCall className="h-3.5 w-3.5" aria-hidden />
          {r.emergencyCall}
        </a>
        <Link
          href="/blood-banks"
          className="inline-flex min-h-11 items-center font-semibold text-ink underline underline-offset-2"
        >
          {r.emergencyBloodBanks}
        </Link>
      </div>
    </aside>
  );
}
