"use client";


import { useLang } from "@/components/LanguageProvider";
import { EmergencyFallbackNote } from "./EmergencyFallbackNote";

export function RequestHero() {
  const { t } = useLang();
  return (
    <div>
    <div className="mt-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        <p className="inline-flex items-center gap-2 rounded-full bg-blood-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-blood">
          <span className="live-dot" /> {t.requestPage.pill}
        </p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          {t.requestPage.title}
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">
          {t.requestPage.lead}
        </p>
      </div>
      <p className="text-[12px] text-ink-soft">
        {t.requestPage.chipSpeed} · {t.requestPage.chipHidden} · {t.requestPage.chipNoSignup}
      </p>
    </div>
    <EmergencyFallbackNote className="mt-4" />
    </div>
  );
}