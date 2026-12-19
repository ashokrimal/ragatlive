"use client";

import Link from "next/link";
import { AlertTriangle, Check, ShieldAlert } from "lucide-react";

import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { useLang } from "./LanguageProvider";

export function LimitationsPageClient() {
  const { t } = useLang();
  const l = t.limitations;

  return (
    <div className="min-h-screen hinge-aware">
      <SiteHeader />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14"
      >
        <div className="max-w-3xl">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-blood">
            {l.eyebrow}
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            {l.title}
          </h1>
          <p className="mt-2 text-[12px] text-ink-soft">{l.updated}</p>
          <p className="mt-5 text-[14px] leading-relaxed text-ink-soft">
            {l.intro}
          </p>
          <p className="mt-3 text-[14px] leading-relaxed text-ink-soft">
            {l.summary}
          </p>
        </div>

        <section
          aria-labelledby="emergency-title"
          className="mt-7 rounded-2xl border-2 border-blood/30 bg-blood/5 p-5 sm:p-6"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-blood" aria-hidden />
            <div>
              <h2
                id="emergency-title"
                className="text-lg font-extrabold tracking-tight text-ink"
              >
                {l.emergencyTitle}
              </h2>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-soft">
                {l.emergencyBody}
              </p>
              <div className="mt-2 flex flex-wrap gap-x-4">
                <Link
                  className="mt-2 inline-flex min-h-11 items-center text-[12px] font-semibold text-blood underline underline-offset-4 hover:text-blood-dark"
                  href="/blood-banks"
                >
                  {l.emergencyBloodBanks}
                </Link>
                <Link
                  className="mt-2 inline-flex min-h-11 items-center text-[12px] font-semibold text-blood underline underline-offset-4 hover:text-blood-dark"
                  href="/request"
                >
                  {l.emergencyPost}
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section id="know" aria-labelledby="know-title" className="mt-12 scroll-mt-24">
          <div className="max-w-3xl">
            <h2
              id="know-title"
              className="text-2xl font-extrabold tracking-tight text-ink"
            >
              {l.knowTitle}
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-soft">
              {l.knowIntro}
            </p>
          </div>

          <h3 className="mt-7 text-lg font-extrabold tracking-tight text-ink">
            {l.worksTitle}
          </h3>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {l.works.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 rounded-xl border border-line bg-white p-3.5 text-[13px] leading-relaxed text-ink-soft"
              >
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <h3 className="mt-8 flex items-center gap-2 text-lg font-extrabold tracking-tight text-ink">
            <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden />
            {l.knowListTitle}
          </h3>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {l.know.map((item) => (
              <li key={item.title} className="rounded-xl border border-line bg-white p-4">
                <h4 className="text-[14px] font-bold text-ink">{item.title}</h4>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                  {item.body}
                </p>
              </li>
            ))}
          </ul>

          <p className="mt-6 max-w-3xl text-[12px] leading-relaxed text-ink-soft">
            {l.note}
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
