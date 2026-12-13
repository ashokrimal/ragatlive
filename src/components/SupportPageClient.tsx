"use client";

import type { Metadata } from "next";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Heart,
  QrCode,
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
import { REPO_NAME, REPO_OWNER, REPO_URL } from "@/shared/contributors";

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

/**
 * Direct sponsor options paid inside Nepal. Drop the QR image at the given
 * path in `public/sponsors/` and the card shows it; until then the card shows
 * a clear placeholder instead of a broken image.
 */
type DirectSponsor = {
  id: string;
  name: string;
  kind: "Wallet" | "Bank";
  qrSrc: string;
  width: number;
  height: number;
  /** Number a phone user can copy when the QR is on their own screen. */
  payTo: string;
  /**
   * Official site. On a phone the wallet app takes over when it handles this
   * link; otherwise the site opens. No guessed app scheme, because a link the
   * browser does not know replaces the page with an error.
   */
  webUrl?: string;
};

const DIRECT_SPONSORS: DirectSponsor[] = [
  {
    id: "esewa",
    name: "eSewa",
    kind: "Wallet",
    qrSrc: "/sponsors/esewa.webp",
    width: 720,
    height: 1119,
    payTo: "9867597146",
    webUrl: "https://esewa.com.np",
  },
  {
    id: "global-ime",
    name: "Global IME Bank",
    kind: "Bank",
    qrSrc: "/sponsors/global-ime.webp",
    width: 720,
    height: 1043,
    payTo: "24507010099907",
  },
  {
    id: "khalti",
    name: "Khalti",
    kind: "Wallet",
    qrSrc: "/sponsors/khalti.webp",
    width: 424,
    height: 673,
    payTo: "9867597146",
    webUrl: "https://khalti.com",
  },
];

/**
 * Phone actions for one sponsor card: copy the number, and open the wallet app.
 * A phone cannot scan a QR code on its own screen, so this is the main path there.
 */
function PayActions({
  number,
  numberLabel,
  webUrl,
  copyLabel,
  copiedLabel,
  copyFailed,
  openLabel,
  openHint,
}: {
  number: string;
  numberLabel: string;
  webUrl?: string;
  copyLabel: string;
  copiedLabel: string;
  copyFailed: string;
  openLabel: string;
  openHint: string;
}) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(number);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <div className="mt-4 rounded-xl border border-line bg-white p-4">
      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">
        {numberLabel}
      </p>
      <p className="tabular mt-1 text-lg font-extrabold tracking-tight text-ink">
        {number}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="btn min-h-11 border border-line-strong bg-paper px-3 text-[13px] text-ink hover:border-ink/30 hover:bg-white"
        >
          {status === "copied" ? (
            <Check className="h-4 w-4 text-blood" />
          ) : (
            <Copy className="h-4 w-4 text-blood" />
          )}
          {status === "copied" ? copiedLabel : copyLabel}
        </button>
        {webUrl && (
          <a
            href={webUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn min-h-11 bg-ink px-3 text-[13px] text-white hover:bg-ink/90"
          >
            <ExternalLink className="h-4 w-4 text-red-300" />
            {openLabel}
          </a>
        )}
      </div>
      <p className="mt-2 text-[11px] leading-snug text-ink-soft">
        {status === "failed" ? copyFailed : openHint}
      </p>
    </div>
  );
}

function SponsorQr({
  src,
  alt,
  width,
  height,
  comingSoon,
  hint,
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  comingSoon: string;
  hint: string;
}) {
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const imgRef = useRef<HTMLImageElement>(null);

  // A server-rendered image can finish loading (or fail) before hydration
  // attaches onLoad/onError, so check the final state once on mount.
  useEffect(() => {
    const el = imgRef.current;
    if (!el || !el.complete) return;
    setStatus(el.naturalWidth > 0 ? "ok" : "error");
  }, []);

  return (
    <div
      className={
        "mt-4 flex w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border bg-white text-center " +
        (status === "ok"
          ? "border-line"
          : "min-h-[220px] border-dashed border-line-strong px-4 py-6")
      }
    >
      {status !== "ok" && (
        <>
          <QrCode className="h-8 w-8 text-ink-soft" aria-hidden="true" />
          <p className="text-[12px] font-bold text-ink">{comingSoon}</p>
          <p className="px-2 text-[11px] leading-snug text-ink-soft">{hint}</p>
        </>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element -- static QR image, no optimisation needed */}
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        ref={imgRef}
        className={status === "ok" ? "block h-auto w-full" : "hidden"}
        onLoad={() => setStatus("ok")}
        onError={() => setStatus("error")}
      />
    </div>
  );
}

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
    <div className="min-h-screen bg-paper hinge-aware">
      <SiteHeader />

      <main id="main-content" tabIndex={-1}>
        {/* Hero */}
        <section className="hero-grid relative overflow-hidden bg-ink text-white">
          <div className="mx-auto max-w-6xl px-4 pb-12 pt-12 sm:px-6 sm:pb-16 sm:pt-16">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.11em] text-white/90">
              <Heart className="h-3.5 w-3.5 text-red-300" fill="currentColor" />
              {s.badge}
            </div>
            <h1 className="mt-5 text-[2.3rem] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-5xl">
              {s.heroTitle}
            </h1>
            <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/85">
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
                  className="rounded-xl border border-white/15 bg-white/5 px-4 py-3"
                >
                  <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-white/75">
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
                className="btn min-h-11 bg-white px-4 text-[14px] text-ink hover:bg-paper"
              >
                <Heart className="h-4 w-4 text-blood" fill="currentColor" />
                {s.donateCta}
              </a>
              <Link
                href="#share"
                className="btn min-h-11 border border-white/25 bg-white/5 px-4 text-[14px] text-white hover:bg-white/10"
              >
                <Share2 className="h-4 w-4" />
                {s.shareCta}
              </Link>
            </div>
          </div>
        </section>

        {/* Why support */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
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
                  className="rounded-xl border border-line bg-paper/70 p-5"
                >
                  <h3 className="text-[15px] font-bold text-ink">{item.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
                    {item.copy}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-6 text-[13px] text-ink-soft">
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
          <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
              {s.donateSection}
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
              {s.chooseHow}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-ink-soft">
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
                      "block rounded-xl border p-5 transition-colors hover:border-ink/30 " +
                      (link.primary
                        ? "border-blood/30 bg-blood-soft/40"
                        : "border-line-strong bg-paper/70")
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
                    <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
                      {link.description}
                    </p>
                    <span className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-blood">
                      {s.donateCta} <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </a>
                </li>
              ))}
            </ul>

            <p className="mt-6 text-[12px] text-ink-soft">
              {s.afterDonating}
            </p>
          </div>
        </section>

        {/* Direct sponsor: Nepal bank and wallets */}
        <section
          id="direct-sponsor"
          className="mx-auto max-w-6xl px-4 pb-4 sm:px-6"
        >
          <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
              {s.directSponsorSection}
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
              {s.directSponsorTitle}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-ink-soft">
              {s.directSponsorBody}
            </p>

            <ul className="mt-6 grid gap-4 md:grid-cols-3">
              {DIRECT_SPONSORS.map((item) => (
                <li
                  key={item.id}
                  className="rounded-xl border border-line-strong bg-paper/70 p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[15px] font-bold text-ink">
                      {item.name}
                    </h3>
                    <span className="rounded-full border border-line-strong bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ink-soft">
                      {item.kind}
                    </span>
                  </div>
                  <PayActions
                    number={item.payTo}
                    numberLabel={
                      item.kind === "Bank" ? s.accountNumber : s.walletNumber
                    }
                    webUrl={item.webUrl}
                    copyLabel={s.copyNumber}
                    copiedLabel={s.numberCopied}
                    copyFailed={s.copyFailed}
                    openLabel={s.openApp.replace("{method}", item.name)}
                    openHint={
                      item.webUrl
                        ? s.openAppHint.replace("{method}", item.name)
                        : s.bankNumberHint
                    }
                  />
                  <div className="hidden md:block">
                    <SponsorQr
                      src={item.qrSrc}
                      alt={s.qrAlt.replace("{method}", item.name)}
                      width={item.width}
                      height={item.height}
                      comingSoon={s.qrPlaceholderTitle}
                      hint={s.qrPlaceholderBody.replace("{method}", item.name)}
                    />
                    <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
                      {s.scanQr.replace("{method}", item.name)}
                    </p>
                  </div>
                  <p className="mt-3 text-[12px] leading-relaxed text-ink-soft md:hidden">
                    {s.qrMobileNote}
                  </p>
                </li>
              ))}
            </ul>

            <p className="mt-6 text-[12px] text-ink-soft">{s.qrSafety}</p>
          </div>
        </section>

        {/* Share */}
        <section id="share" className="mx-auto max-w-6xl px-4 pb-4 sm:px-6">
          <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
              {s.shareSection}
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
              {s.spreadWord}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-ink-soft">
              {s.spreadBody}
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              {SHARE_LINKS.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn min-h-11 border border-line-strong bg-paper px-4 text-[13px] text-ink hover:border-ink/30 hover:bg-white"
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
          <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
                  {s.supportersSection}
                </p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
                  {s.peopleFunding}
                </h2>
              </div>
              <p className="text-xs text-ink-soft">
                {supporters.length === 1
                  ? s.optInOne
                  : s.optInMany.replace("{n}", String(supporters.length))}
              </p>
            </div>

            {supporters.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-line bg-paper/60 p-8 text-center">
                <Sparkles className="mx-auto h-8 w-8 text-blood/70" />
                <p className="mt-3 text-[14px] font-semibold text-ink">
                  {s.beFirst}
                </p>
                <p className="mt-1 text-[13px] text-ink-soft">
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
                      className="rounded-xl border border-line bg-paper/70 p-4"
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
                            <p className="mt-1 text-[12px] italic text-ink-soft">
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
                      <p className="mt-2 text-[11px] text-ink-soft">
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
              <p className="text-[13px] text-white/85">
                <Users className="mr-1.5 inline h-4 w-4 text-red-300" />
                {s.wantNameHere}
              </p>
              <a
                href={DONATION_LINKS[0].href}
                target="_blank"
                rel="noopener noreferrer"
                className="btn min-h-11 bg-white px-4 text-[13px] text-ink hover:bg-paper"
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
