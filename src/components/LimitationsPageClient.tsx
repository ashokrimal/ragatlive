"use client";

import Link from "next/link";
import { AlertTriangle, Check, Minus, ShieldAlert, X } from "lucide-react";

import { fill } from "@/shared/i18n";
import type { ChecklistItem } from "@/shared/i18n/locales/limitations";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { useLang } from "./LanguageProvider";

const issueUrl = (issue: number) =>
  `https://github.com/ashokrimal/ragatlive/issues/${issue}`;

const issueLinkClass =
  "mt-2 inline-flex min-h-11 items-center text-[12px] font-semibold text-blood underline underline-offset-4 hover:text-blood-dark";

function IssueLink({ issue }: { issue: number | null }) {
  const { t } = useLang();
  if (issue === null) return null;
  return (
    <a className={issueLinkClass} href={issueUrl(issue)} rel="noreferrer">
      {fill(t.limitations.issueLink, { n: issue })}
    </a>
  );
}

function StatusBadge({ item }: { item: ChecklistItem }) {
  const { t } = useLang();
  const label =
    item.status === "done"
      ? t.limitations.statusDone
      : item.status === "partial"
        ? t.limitations.statusPartial
        : t.limitations.statusMissing;
  const style =
    item.status === "done"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : item.status === "partial"
        ? "border-amber-200 bg-amber-50 text-amber-800"
        : "border-blood/25 bg-blood/5 text-blood";
  const Icon =
    item.status === "done" ? Check : item.status === "partial" ? Minus : X;

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${style}`}
    >
      <Icon className="h-3 w-3" aria-hidden />
      {label}
    </span>
  );
}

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
          <nav
            aria-label={l.jumpLabel}
            className="mt-5 flex flex-wrap gap-2"
          >
            <a
              href="#know"
              className="btn btn-outline min-h-11 px-4 text-[13px]"
            >
              {l.jumpKnow}
            </a>
            <a
              href="#developer"
              className="btn btn-outline min-h-11 px-4 text-[13px]"
            >
              {l.jumpDeveloper}
            </a>
          </nav>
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
                <Link className={issueLinkClass} href="/blood-banks">
                  {l.emergencyBloodBanks}
                </Link>
                <Link className={issueLinkClass} href="/request">
                  {l.emergencyPost}
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section
          id="know"
          aria-labelledby="know-title"
          className="mt-12 scroll-mt-24"
        >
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
              <li
                key={item.title}
                className="rounded-xl border border-line bg-white p-4"
              >
                <h4 className="text-[14px] font-bold text-ink">
                  {item.title}
                </h4>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                  {item.body}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section
          id="developer"
          aria-labelledby="developer-title"
          className="mt-12 scroll-mt-24"
        >
          <div className="max-w-3xl">
            <h2
              id="developer-title"
              className="text-2xl font-extrabold tracking-tight text-ink"
            >
              {l.devTitle}
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-soft">
              {l.devIntro}
            </p>
          </div>

          <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="space-y-10">
              <section aria-labelledby="limited-title">
                <h3
                  id="limited-title"
                  className="text-xl font-extrabold tracking-tight text-ink"
                >
                  {l.limitedTitle}
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-soft">
                  {l.limitedIntro}
                </p>
                <ul className="mt-4 space-y-3">
                  {l.limited.map((item) => (
                    <li
                      key={item.title}
                      className="rounded-xl border border-line bg-white p-4"
                    >
                      <h4 className="text-[14px] font-bold text-ink">
                        {item.title}
                      </h4>
                      <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                        {item.body}
                      </p>
                      <IssueLink issue={item.issue} />
                    </li>
                  ))}
                </ul>
              </section>

              <section aria-labelledby="not-ready-title">
                <h3
                  id="not-ready-title"
                  className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-ink"
                >
                  <AlertTriangle className="h-5 w-5 text-blood" aria-hidden />
                  {l.notReadyTitle}
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-soft">
                  {l.notReadyIntro}
                </p>
                <ul className="mt-4 space-y-3">
                  {l.notReady.map((item) => (
                    <li
                      key={item.title}
                      className="rounded-xl border border-blood/15 bg-white p-4"
                    >
                      <h4 className="text-[14px] font-bold text-ink">
                        {item.title}
                      </h4>
                      <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                        {item.body}
                      </p>
                      <IssueLink issue={item.issue} />
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <aside
              aria-labelledby="checklist-title"
              className="h-fit rounded-2xl border border-line bg-white p-5 lg:sticky lg:top-24"
            >
              <h3
                id="checklist-title"
                className="text-lg font-extrabold tracking-tight text-ink"
              >
                {l.checklistTitle}
              </h3>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
                {l.checklistIntro}
              </p>
              <ul className="mt-4 space-y-3">
                {l.checklist.map((item) => (
                  <li
                    key={item.label}
                    className="border-t border-line pt-3 first:border-0 first:pt-0"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[12.5px] font-semibold leading-snug text-ink">
                        {item.label}
                      </p>
                      <StatusBadge item={item} />
                    </div>
                    {item.issue !== null ? (
                      <a
                        className={issueLinkClass}
                        href={issueUrl(item.issue)}
                        rel="noreferrer"
                      >
                        {fill(l.issueLink, { n: item.issue })}
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
              <p className="mt-4 border-t border-line pt-3 text-[11.5px] leading-relaxed text-ink-soft">
                {l.note}
              </p>
              <a
                className="mt-2 inline-flex min-h-11 items-center text-[12px] font-semibold text-blood underline underline-offset-4"
                href="https://github.com/ashokrimal/ragatlive/issues"
                rel="noreferrer"
              >
                {l.openIssues}
              </a>
            </aside>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
