"use client";

import { Clock3, PhoneCall, ShieldCheck } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";

export function RequestHero() {
  const { t } = useLang();
  return (
    <div className="mt-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        <p className="inline-flex items-center gap-2 rounded-full bg-blood-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-blood">
          <span className="live-dot" /> {t.requestPage.pill}
        </p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          {t.requestPage.title}
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
          {t.requestPage.lead}
        </p>
      </div>
      <div className="flex flex-wrap gap-4 text-[12px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <Clock3 className="h-3.5 w-3.5 text-blood" /> {t.requestPage.chipSpeed}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-safe" /> {t.requestPage.chipHidden}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <PhoneCall className="h-3.5 w-3.5 text-ink" /> {t.requestPage.chipNoSignup}
        </span>
      </div>
    </div>
  );
}