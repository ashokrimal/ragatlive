"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Droplet, MapPin, MessageCircle, Plus, Users } from "lucide-react";
import heroCoordinationImg from "@/assets/images/hero_blood_coordination_1796654356427.webp";
import gateMobileImg from "@/assets/images/hospital_gate_mobile_1796654355455.webp";
import type { PublicRequest } from "@/shared/types";
import { fill, relativeTime } from "@/shared/i18n";
import { useLang } from "./LanguageProvider";
import { formatPlace } from "@/shared/place";
import { AnimatedNumber, Reveal, Stagger, StaggerItem } from "./Motion";
import type { BoardStats } from "./LiveBoard";

export function HomeHeroAndStats({
  stats,
  spotlight,
  whatsappHref,
}: {
  stats: BoardStats;
  spotlight: PublicRequest | null;
  whatsappHref?: string | null;
}) {
  const { lang, t } = useLang();
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
  }, []);

  const kpis = [
    { value: stats.activeRequests, label: t.home.statActive, tone: "text-ink" },
    { value: stats.criticalRequests, label: t.home.statCritical, tone: "text-blood" },
    { value: stats.availableDonors, label: t.home.statDonors, tone: "text-ink" },
    { value: stats.fulfilledTotal, label: t.home.statFulfilled, tone: "text-safe" },
  ];

  return (
    <>
      <link
        rel="preload"
        as="image"
        href={heroCoordinationImg.src}
        type="image/webp"
        fetchPriority="high"
      />
      <section className="border-b border-line bg-paper">
      <div className="mx-auto max-w-6xl px-4 pb-12 pt-8 sm:px-6 sm:pb-16 sm:pt-12">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line/80 pb-4">
          <p className="text-xs font-medium text-ink-soft sm:text-sm">
            {t.home.eyebrow}
          </p>
        </div>

        <div className="mt-8 grid items-stretch gap-10 [&>*]:min-w-0 lg:mt-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12">
          <Stagger className="flex flex-col justify-center" delay={0.04} gap={0.07}>
            <StaggerItem>
              <h1 className="font-display text-[clamp(2.35rem,4.5vw,3.75rem)] font-extrabold leading-[1.04] tracking-[-0.03em] text-ink">
                {t.home.heroTitle}
              </h1>
            </StaggerItem>

            <StaggerItem>
              <p className="mt-4 max-w-xl text-[15px] leading-[1.65] text-ink-soft sm:text-base">
                {t.home.heroBody}
              </p>
            </StaggerItem>

            <StaggerItem>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/request"
                  className="btn btn-blood min-h-12 px-6 text-[15px]"
                >
                  <Droplet className="h-4 w-4" fill="currentColor" aria-hidden />
                  {t.home.ctaNeedBlood}
                </Link>
                <Link
                  href="/donor"
                  className="btn btn-outline min-h-12 px-5 text-[15px]"
                >
                  <Users className="h-4 w-4" aria-hidden />
                  {t.home.ctaBecomeDonor}
                </Link>
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-outline min-h-12 px-5 text-[15px]"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden />
                    Open WhatsApp
                  </a>
                )}
              </div>
            </StaggerItem>

            <StaggerItem>
              <p className="mt-6 text-xs text-ink-soft sm:text-[13px]">
                {t.home.assurances}
              </p>
            </StaggerItem>
          </Stagger>

          <Reveal className="flex" delay={0.12} y={16}>
            <div className="relative flex min-h-[300px] w-full flex-col justify-end overflow-hidden rounded-2xl border border-line bg-ink lg:min-h-[420px]">
              {!heroImgFailed ? (
                <img
                  src={heroCoordinationImg.src}
                  alt={t.home.heroImageAlt}
                  width={900}
                  height={672}
                  fetchPriority="high"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="absolute inset-0 h-full w-full object-cover object-center"
                />
              ) : (
                <div
                  aria-hidden
                  className="absolute inset-0 bg-gradient-to-br from-garnet via-ink to-ink"
                />
              )}

              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/10"
              />

              {spotlight ? (
                <div className="relative z-10 flex flex-col gap-2 p-6 text-white">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-white/85">
                    <span className="font-semibold text-red-300">
                      {t.home.spotlightLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-semibold text-white tabular">
                      {spotlight.bloodGroup}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular">
                      {fill(
                        spotlight.unitsNeeded > 1
                          ? t.home.spotlightUnitsPlural
                          : t.home.spotlightUnits,
                        { n: spotlight.unitsNeeded },
                      )}
                    </span>
                    {now !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {relativeTime(lang, spotlight.createdAt, now, t)}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <p className="font-display text-lg font-bold leading-snug text-white sm:text-xl">
                        {spotlight.hospitalName}
                      </p>
                      <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-white/80">
                        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        {formatPlace(spotlight.city, spotlight.district)}
                      </p>
                    </div>
                    <Link
                      href={`/r/${spotlight.shortCode}`}
                      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-paper"
                    >
                      {t.home.spotlightView}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 p-6 text-white">
                  <p className="text-sm font-medium text-white/90">
                    {stats.activeRequests > 0
                      ? t.home.heroCaption
                      : t.home.heroCaptionQuiet}
                  </p>
                  <Link
                    href="/request"
                    className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-paper"
                  >
                    {t.home.heroCaptionCta}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                  </Link>
                </div>
              )}
            </div>
          </Reveal>
        </div>
      </div>

      <div className="border-t border-line bg-white">
        <dl className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-y divide-line sm:grid-cols-4 sm:divide-y-0">
          {kpis.map((item) => (
            <div key={item.label} className="px-4 py-5 sm:px-6 sm:py-6">
              <dt className="text-xs font-medium text-ink-soft sm:text-sm">
                {item.label}
              </dt>
              <dd
                className={`mt-1.5 font-mono text-2xl font-semibold tracking-tight tabular sm:text-3xl ${item.tone}`}
              >
                <AnimatedNumber value={item.value} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
      </section>
    </>
  );
}

export function HomeMechanism({
  whatsappHref,
}: {
  whatsappHref?: string | null;
} = {}) {
  const { t } = useLang();
  const [gateImgFailed, setGateImgFailed] = useState(false);

  const steps = [
    {
      num: t.home.step1Num,
      title: t.home.step1Title,
      body: t.home.step1Body,
    },
    {
      num: t.home.step2Num,
      title: t.home.step2Title,
      body: t.home.step2Body,
    },
    {
      num: t.home.step3Num,
      title: t.home.step3Title,
      body: t.home.step3Body,
    },
  ];

  return (
    <section className="border-t border-line bg-white py-16 sm:py-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-14">
          <Reveal className="lg:col-span-5">
            <p className="text-sm font-semibold text-blood">
              {t.home.mechanismEyebrow}
            </p>
            <h2 className="font-display mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {t.home.mechanismTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft sm:text-[15px]">
              {t.home.mechanismLead}
            </p>

            <div className="mt-6 overflow-hidden rounded-2xl border border-line bg-paper">
              {!gateImgFailed ? (
                <img
                  src={gateMobileImg.src}
                  alt={t.home.mechanismImageAlt}
                  width={900}
                  height={672}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setGateImgFailed(true)}
                  className="aspect-[4/3] w-full object-cover"
                />
              ) : (
                <div className="grid aspect-[4/3] w-full place-items-center bg-gradient-to-br from-paper to-blush p-6">
                  <Droplet className="h-10 w-10 text-blood/40" aria-hidden />
                </div>
              )}
            </div>

            <div className="mt-4">
              <Link
                href="/bots"
                className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-blood underline-offset-4 hover:underline"
              >
                <MessageCircle className="h-4 w-4" aria-hidden />
                {t.home.mechanismWhatsappLink}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold text-ink hover:border-blood/40"
                >
                  <MessageCircle className="h-4 w-4 text-safe" aria-hidden />
                  Open WhatsApp
                </a>
              )}
            </div>
          </Reveal>

          <div className="lg:col-span-7 lg:flex lg:flex-col lg:justify-center">
            <ol className="divide-y divide-line border-y border-line">
              {steps.map((step) => (
                <li
                  key={step.num}
                  className="grid gap-3 py-6 sm:grid-cols-[3.25rem_1fr] sm:gap-5 sm:py-7"
                >
                  <span className="font-mono text-base font-semibold text-blood tabular">
                    {step.num}
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-bold tracking-tight text-ink">
                      {step.title}
                    </h3>
                    <p className="mt-2 max-w-xl text-sm leading-[1.65] text-ink-soft sm:text-[15px]">
                      {step.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
  );
}

export function HomeCtaBand() {
  const { t } = useLang();

  return (
    <section className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 sm:pt-6">
      <Reveal>
        <div className="rounded-2xl bg-ink px-6 py-10 text-white sm:px-12 sm:py-14">
          <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl">
              <p className="text-sm font-medium text-red-300 tracking-[0.01em]">
                {t.home.ctaBandEyebrow}
              </p>
              <h2 className="font-display mt-2.5 text-2xl font-bold leading-[1.15] tracking-tight text-white sm:text-3xl">
                {t.home.ctaBandTitle}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/80 tracking-[0.01em] sm:text-[15px]">
                {t.home.ctaBandBody}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <Link
                href="/request"
                className="btn min-h-12 bg-blood px-6 text-sm font-semibold text-white transition-colors hover:bg-blood-dark"
              >
                <Plus className="h-4 w-4" aria-hidden />
                {t.home.ctaBandPrimary}
              </Link>
              <Link
                href="/donor"
                className="btn min-h-12 border border-white/25 bg-transparent px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                {t.home.ctaBandSecondary}
              </Link>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
