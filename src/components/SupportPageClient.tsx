"use client";

import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Heart,
  Share2,
  Sparkles,
  Users,
} from "lucide-react";
import { CopyLinkButton } from "@/components/CopyLinkButton";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { useLang } from "@/components/LanguageProvider";
import {
  SUPPORTERS,
  SUPPORTER_TIERS,
  TIER_RANK,
} from "@/data/supporters";
import { REPO_NAME, REPO_OWNER, REPO_URL } from "@/lib/contributors";

const DONATION_LINKS = [
  {
    label: "GitHub Sponsors",
    href: `https://github.com/sponsors/${REPO_OWNER}`,
    description: "Monthly or one-time, through GitHub. Recurring support is the most useful.",
    primary: true,
  },
  {
    label: "Ko-fi",
    href: "https://ko-fi.com/ashokrimal",
    description: "One-time tip, no account required for the donor.",
    primary: false,
  },
  {
    label: "Buy Me a Coffee",
    href: "https://buymeacoffee.com/ashokrimal",
    description: "Small one-time contribution.",
    primary: false,
  },
];

const SHARE_LINKS = [
  {
    label: "WhatsApp",
    href: `https://wa.me/?text=${encodeURIComponent(
      "RagatLive — free, open-source blood coordination for Nepal. Post a request or register as a donor: " + REPO_URL,
    )}`,
  },
  {
    label: "X / Twitter",
    href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(
      "RagatLive — free, open-source blood coordination for Nepal. " + REPO_URL,
    )}`,
  },
  {
    label: "Facebook",
    href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(REPO_URL)}`,
  },
];

export function SupportPageClient() {
  const { t } = useLang();
  const s = t.support;
  const supporters = [...SUPPORTERS].sort(
    (a, b) =>
      TIER_RANK[b.tier] - TIER_RANK[a.tier] || b.date.localeCompare(a.date),
  );

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />

      <main>
        {/* Hero */}
        <section className="hero-grid relative overflow-hidden bg-ink text-white">
          <div className="mx-auto max-w-6xl px-4 pb-12 pt-12 sm:px-6 sm:pb-16 sm:pt-16">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.11em] text-white/80">
              <Heart className="h-3.5 w-3.5 text-red-300" fill="currentColor" />
              {s.badge}
            </div>
            <h1 className="mt-5 text-[2.3rem] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-5xl">
              {s.heroTitle}
            </h1>
            <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-slate-300">
              {s.heroBody}
            </p>

            <dl className="mt-8 grid max-w-xl grid-cols-3 gap-3">
              {[
                { label: s.statSupporters, value: supporters.length },
                { label: s.statRepo, value: REPO_NAME },
                { label: s.statLicense, value: "MIT" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-white/10 bg-white/5 px-4 py-3"
                >
                  <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                    {item.label}
                  </dt>
                  <dd className="tabular mt-1 truncate text-xl font-extrabold text-white">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-6 flex flex-wrap gap-2">
              <a
                href={DONATION_LINKS[0].href}
                target="_blank"
                rel="noopener noreferrer"
                className="btn min-h-11 bg-white px-4 text-[14px] text-ink hover:bg-slate-100"
              >
                <Heart className="h-4 w-4 text-blood" fill="currentColor" />
                {s.donateCta}
              </a>
              <Link
                href="#share"
                className="btn min-h-11 border border-white/20 bg-white/5 px-4 text-[14px] text-white hover:bg-white/10"
              >
                <Share2 className="h-4 w-4" />
                {s.shareCta}
              </Link>
            </div>
          </div>
        </section>

        {/* Why support */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
              {s.whereMoneyGoes}
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
              {s.realCosts}
            </h2>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {[
                { title: s.costHostingTitle, copy: s.costHostingCopy },
                { title: s.costMessagingTitle, copy: s.costMessagingCopy },
                { title: s.costDomainTitle, copy: s.costDomainCopy },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-xl border border-slate-100 bg-paper/70 p-5"
                >
                  <h3 className="text-[15px] font-bold text-ink">{item.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">
                    {item.copy}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-6 text-[13px] text-slate-500">
              {s.volunteerNote}{" "}
              <Link href="/contributors" className="font-semibold text-blood hover:underline">
                {s.contributorsLink}
              </Link>
              .
            </p>
          </div>
        </section>

        {/* Donate */}
        <section className="mx-auto max-w-6xl px-4 pb-4 sm:px-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
              {s.donateSection}
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
              {s.chooseHow}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-500">
              {s.chooseHowBody}
            </p>

            <ul className="mt-6 grid gap-3 md:grid-cols-3">
              {DONATION_LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={
                      "block rounded-xl border p-5 transition-colors hover:border-slate-300 " +
                      (link.primary
                        ? "border-blood/30 bg-blood-soft/40"
                        : "border-slate-200 bg-paper/70")
                    }
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-[15px] font-bold text-ink">{link.label}</h3>
                      {link.primary && (
                        <span className="rounded-full bg-blood px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                          {s.recommended}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">
                      {link.description}
                    </p>
                    <span className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-blood">
                      {s.donateCta} <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </a>
                </li>
              ))}
            </ul>

            <p className="mt-6 text-[12px] text-slate-400">
              {s.afterDonating}
            </p>
          </div>
        </section>

        {/* Share */}
        <section id="share" className="mx-auto max-w-6xl px-4 pb-4 sm:px-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
              {s.shareSection}
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
              {s.spreadWord}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-500">
              {s.spreadBody}
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              {SHARE_LINKS.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn min-h-10 border border-slate-200 bg-paper px-4 text-[13px] text-ink hover:border-slate-300 hover:bg-white"
                >
                  <Share2 className="h-4 w-4 text-blood" />
                  {link.label}
                </a>
              ))}
              <CopyLinkButton url={REPO_URL} />
            </div>
          </div>
        </section>

        {/* Supporters */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
                  {s.supportersSection}
                </p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
                  {s.peopleFunding}
                </h2>
              </div>
              <p className="text-xs text-slate-500">
                {supporters.length === 1
                  ? s.optInOne
                  : s.optInMany.replace("{n}", String(supporters.length))}
              </p>
            </div>

            {supporters.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-paper/60 p-8 text-center">
                <Sparkles className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-3 text-[14px] font-semibold text-ink">
                  {s.beFirst}
                </p>
                <p className="mt-1 text-[13px] text-slate-500">
                  {s.beFirstBody}
                </p>
              </div>
            ) : (
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {supporters.map((s2) => {
                  const tier = SUPPORTER_TIERS[s2.tier];
                  return (
                    <li
                      key={s2.name + s2.date}
                      className="rounded-xl border border-slate-200 bg-paper/70 p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          {s2.url ? (
                            <a
                              href={s2.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="truncate text-[14px] font-bold text-ink hover:text-blood"
                            >
                              {s2.name}
                            </a>
                          ) : (
                            <p className="truncate text-[14px] font-bold text-ink">
                              {s2.name}
                            </p>
                          )}
                          {s2.message && (
                            <p className="mt-1 text-[12px] italic text-slate-500">
                              &ldquo;{s2.message}&rdquo;
                            </p>
                          )}
                        </div>
                        <span
                          className={
                            "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide " +
                            tier.color
                          }
                        >
                          {tier.label}
                        </span>
                      </div>
                      <p className="mt-2 text-[11px] text-slate-400">
                        {new Date(s2.date).toLocaleDateString("en-GB", {
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ink px-5 py-4 text-white">
              <p className="text-[13px] text-slate-300">
                <Users className="mr-1.5 inline h-4 w-4 text-red-300" />
                {s.wantNameHere}
              </p>
              <a
                href={DONATION_LINKS[0].href}
                target="_blank"
                rel="noopener noreferrer"
                className="btn min-h-10 bg-white px-4 text-[13px] text-ink hover:bg-slate-100"
              >
                <Heart className="h-4 w-4 text-blood" fill="currentColor" />
                {s.becomeSupporter}
              </a>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
