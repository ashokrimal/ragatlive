"use client";

import type { Metadata } from "next";
import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  Flag,
  Heart,
  Languages,
  QrCode,
  Share2,
  Sparkles,
  Users,
} from "lucide-react";
import { CopyLinkButton } from "@/components/CopyLinkButton";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { SponsorReportForm } from "@/components/SponsorReportForm";
import { SupporterNameRequestForm } from "@/components/SupporterNameRequestForm";
import { useLang } from "@/components/LanguageProvider";
import {
  LEDGER_COST_KINDS,
  LEDGER_METHOD_KEYS,
  type LedgerCostKind,
  type LedgerSummary,
} from "@/data/ledger";
import {
  BUSINESS_SPONSORS,
  SUPPORTER_TIERS,
  TIER_BANDS,
  TIER_RANK,
  type BusinessSponsor,
  type Supporter,
  type TierBand,
} from "@/data/supporters";
import { REPO_OWNER, REPO_URL } from "@/shared/contributors";
import { DIRECT_SPONSORS } from "@/shared/direct-sponsors";
import { normalizeCustomAmount } from "@/shared/amounts";
import { absoluteUrl } from "@/shared/utils";

const DONATION_LINKS = [
  {
    label: "GitHub Sponsors",
    href: `https://github.com/sponsors/${REPO_OWNER}`,
    descKey: "githubSponsorDesc",
  },
  {
    label: "Ko-fi",
    href: "https://ko-fi.com/ashokrimal",
    descKey: "kofiDesc",
  },
] as const;

function QrImage({
  src,
  srcSet,
  alt,
  width,
  height,
  comingSoon,
  hint,
}: {
  src: string;
  srcSet?: string;
  alt: string;
  width: number;
  height: number;
  comingSoon: string;
  hint: string;
}) {
  // Show the QR from the first paint. Switch to the placeholder only when the
  // file is missing or the image fails to load.
  const [failed, setFailed] = useState(!src);
  const imgRef = useRef<HTMLImageElement>(null);

  // A server-rendered image can fail before hydration attaches onError, so
  // check the final state once on mount.
  useEffect(() => {
    const el = imgRef.current;
    if (!el || !el.complete) return;
    if (el.naturalWidth === 0) setFailed(true);
  }, []);

  if (failed) {
    return (
      <div className="flex min-h-[200px] flex-col items-center justify-center gap-2 px-4 py-8 text-center">
        <QrCode className="h-8 w-8 text-ink-soft" aria-hidden="true" />
        <p className="text-[12px] font-bold text-ink">{comingSoon}</p>
        <p className="text-[11px] leading-snug text-ink-soft">{hint}</p>
      </div>
    );
  }

  return (
    /* eslint-disable-next-line @next/next/no-img-element -- static QR image, no optimisation needed */
    <img
      src={src}
      srcSet={srcSet}
      sizes="240px"
      alt={alt}
      width={width}
      height={height}
      ref={imgRef}
      draggable={false}
      className="block h-auto w-full select-none"
      onError={() => setFailed(true)}
    />
  );
}

// Example gift amounts, not cost figures. Tapping a chip copies the plain
// number so a donor can paste it in the wallet app.
const SUGGESTED_AMOUNTS = ["100", "500", "1000"];

function formatAmount(amount: string) {
  return Number(amount).toLocaleString("en-IN");
}

// Show only the last four digits on the page so a screenshot does not expose
// the full wallet or bank number. The copy button still copies the full number.
function maskNumber(value: string) {
  const clean = value.replace(/\s+/g, "");
  return clean.length > 4 ? `•••• ${clean.slice(-4)}` : "••••";
}

// Jump links open a collapsed section before they scroll to it.
function openDetailsAndScroll(
  event: ReactMouseEvent<HTMLAnchorElement>,
  id: string,
) {
  const target = document.getElementById(id);
  if (!target) return;
  event.preventDefault();
  const details = target.closest("details");
  if (details) details.open = true;
  target.scrollIntoView({ behavior: "smooth", block: "start" });
  window.history.replaceState(null, "", `#${id}`);
}

function formatTierNumber(value: number) {
  return value.toLocaleString("en-IN");
}

// Rupees with thousands separators. A negative balance carries a minus sign.
function formatRupees(amount: number) {
  const text = Math.abs(amount).toLocaleString("en-IN");
  return amount < 0 ? `-Rs ${text}` : `Rs ${text}`;
}

// The date is a plain YYYY-MM-DD day, so read it in UTC and never let the
// browser timezone shift it to the day before.
function formatLedgerDate(date: string, months: readonly string[]) {
  const day = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(day.getTime())) return date;
  return `${day.getUTCDate()} ${months[day.getUTCMonth()]} ${day.getUTCFullYear()}`;
}

export function SupportPageClient({
  supporters: approvedSupporters,
  ledger,
}: {
  supporters: Supporter[];
  ledger: LedgerSummary;
}) {
  const { t } = useLang();
  const s = t.support;
  const tierLabels = {
    seed: s.tierSeed,
    friend: s.tierFriend,
    patron: s.tierPatron,
    champion: s.tierChampion,
  };
  // The band text comes from TIER_BANDS, so it always matches tierForAmount.
  const tierBandLabel = (band: TierBand) => {
    if (band.max === null) {
      return s.tierBandFrom.replace("{min}", formatTierNumber(band.min));
    }
    if (band.min === 0) {
      return s.tierSeedBand.replace("{max}", formatTierNumber(band.max));
    }
    return s.tierBandRange
      .replace("{min}", formatTierNumber(band.min))
      .replace("{max}", formatTierNumber(band.max));
  };
  const shareUrl = absoluteUrl("/support");
  const shareLinks = [
    {
      label: "WhatsApp",
      href: `https://wa.me/?text=${encodeURIComponent(
        s.shareText.replace("{url}", shareUrl),
      )}`,
    },
    {
      label: "X / Twitter",
      href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(
        s.shareTextShort.replace("{url}", shareUrl),
      )}`,
    },
    {
      label: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
    },
    {
      label: "Telegram",
      href: `https://t.me/share/url?url=${encodeURIComponent(
        shareUrl,
      )}&text=${encodeURIComponent(s.shareTextPlain)}`,
    },
  ];
  const supporters = [...approvedSupporters].sort(
    (a, b) =>
      TIER_RANK[b.tier] - TIER_RANK[a.tier] || b.date.localeCompare(a.date),
  );
  const [openCards, setOpenCards] = useState<Record<string, boolean>>({
    esewa: true,
  });
  const [copyStatus, setCopyStatus] = useState<{
    id: string;
    state: "copied" | "failed";
  } | null>(null);

  const [amountStatus, setAmountStatus] = useState<{
    amount: string;
    state: "copied" | "failed" | "invalid";
  } | null>(null);
  const [otherOpen, setOtherOpen] = useState(false);
  const [otherAmount, setOtherAmount] = useState("");

  // A link such as /support#name-request must open the name form, not leave
  // it collapsed after the page scrolls.
  useEffect(() => {
    if (window.location.hash !== "#name-request") return;
    const target = document.getElementById("name-request");
    if (target instanceof HTMLDetailsElement) {
      target.open = true;
      target.scrollIntoView({ block: "start" });
    }
  }, []);

  async function copyNumber(id: string, number: string) {
    try {
      await navigator.clipboard.writeText(number);
      setCopyStatus({ id, state: "copied" });
    } catch {
      setCopyStatus({ id, state: "failed" });
    }
  }

  async function copyAmount(amount: string) {
    try {
      await navigator.clipboard.writeText(amount);
      setAmountStatus({ amount, state: "copied" });
    } catch {
      setAmountStatus({ amount, state: "failed" });
    }
  }

  async function copyOtherAmount() {
    const amount = normalizeCustomAmount(otherAmount);
    if (!amount) {
      setAmountStatus({ amount: "", state: "invalid" });
      return;
    }
    await copyAmount(amount);
  }

  function escapeIcs(value: string) {
    return value
      .replace(/\\/g, "\\\\")
      .replace(/\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");
  }

  function formatIcsDate(date: Date) {
    const pad = (value: number) => String(value).padStart(2, "0");
    return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(
      date.getDate(),
    )}T${pad(date.getHours())}${pad(date.getMinutes())}${pad(
      date.getSeconds(),
    )}`;
  }

  function downloadMonthlyReminder() {
    const sponsor = DIRECT_SPONSORS.find((item) => item.payTo) ?? null;
    const number = sponsor?.payTo ?? "";
    const amount = "500";
    const reminderLabel =
      s.monthlyReminderButton ??
      s.monthlyReminder ??
      s.remindMeMonthly ??
      s.reminderButton ??
      "Remind me every month";
    const title =
      s.monthlyReminderTitle ?? s.monthlyTitle ?? "Support RagatLive";
    const bodyTemplate =
      s.monthlyReminderBody ??
      s.monthlyReminderDescription ??
      "Suggested gift: Rs {amount}. Send it to wallet number {number}.";
    const description = bodyTemplate
      .replace("{amount}", amount)
      .replace("{number}", number);
    const start = new Date();
    start.setMonth(start.getMonth() + 1);
    start.setHours(10, 0, 0, 0);
    const end = new Date(start.getTime() + 30 * 60 * 1000);
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//RagatLive//Monthly Support Reminder//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      `UID:ragatlive-monthly-support-${sponsor?.id ?? "wallet"}@ragatlive`,
      `DTSTAMP:${formatIcsDate(new Date())}`,
      `DTSTART:${formatIcsDate(start)}`,
      `DTEND:${formatIcsDate(end)}`,
      `RRULE:FREQ=MONTHLY;INTERVAL=1;BYMONTHDAY=${start.getDate()}`,
      `SUMMARY:${escapeIcs(title)}`,
      `DESCRIPTION:${escapeIcs(description)}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ];
    const blob = new Blob([lines.join("\r\n")], {
      type: "text/calendar;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "ragatlive-monthly-support.ics";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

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

            <nav
              aria-label={s.indexLabel}
              className="mt-6 flex flex-wrap gap-2 border-t border-white/10 pt-5 text-[13px]"
            >
              <a
                href="#ways-to-give"
                className="inline-flex min-h-11 items-center rounded-lg border border-white/15 bg-white/5 px-3 font-semibold text-white/90 hover:bg-white/10"
              >
                {s.indexWaysToGive}
              </a>
              <a
                href="#report-payment"
                onClick={(event) =>
                  openDetailsAndScroll(event, "report-payment")
                }
                className="inline-flex min-h-11 items-center rounded-lg border border-white/15 bg-white/5 px-3 font-semibold text-white/90 hover:bg-white/10"
              >
                {s.indexReport}
              </a>
              <a
                href="#ledger"
                className="inline-flex min-h-11 items-center rounded-lg border border-white/15 bg-white/5 px-3 font-semibold text-white/90 hover:bg-white/10"
              >
                {s.indexLedger}
              </a>
              <a
                href="#supporters"
                className="inline-flex min-h-11 items-center rounded-lg border border-white/15 bg-white/5 px-3 font-semibold text-white/90 hover:bg-white/10"
              >
                {s.indexSupporters}
              </a>
              <a
                href="#share"
                className="inline-flex min-h-11 items-center rounded-lg border border-white/15 bg-white/5 px-3 font-semibold text-white/90 hover:bg-white/10"
              >
                {s.indexShare}
              </a>
            </nav>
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
                {
                  kind: "hosting" as const,
                  title: s.costHostingTitle,
                  copy: s.costHostingCopy,
                  period: s.costHostingPeriod,
                },
                {
                  kind: "messaging" as const,
                  title: s.costMessagingTitle,
                  copy: s.costMessagingCopy,
                  period: s.costMessagingPeriod,
                },
                {
                  kind: "domain" as const,
                  title: s.costDomainTitle,
                  copy: s.costDomainCopy,
                  period: s.costDomainPeriod,
                },
              ].map((item) => {
                const paid = ledger.paidByKind[item.kind];
                return (
                  <div
                    key={item.title}
                    className="rounded-xl border border-line bg-paper/70 p-5"
                  >
                    <h3 className="text-[15px] font-bold text-ink">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-[11px] font-semibold text-blood">
                      {item.period}
                    </p>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
                      {item.copy}
                    </p>
                    <p className="mt-3 text-[12px] font-semibold text-ink">
                      {paid > 0
                        ? s.ledgerPaid.replace(
                            "{amount}",
                            formatRupees(paid),
                          )
                        : s.ledgerNoBills}
                    </p>
                    {paid > 0 && (
                      <a
                        href={`#ledger-${item.kind}`}
                        onClick={(event) =>
                          openDetailsAndScroll(event, `ledger-${item.kind}`)
                        }
                        className="mt-1 inline-flex min-h-11 items-center gap-1 text-[12px] font-semibold text-blood hover:underline"
                      >
                        {s.ledgerSeeLines}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="mt-4 rounded-xl border border-line bg-paper/70 p-5">
              <h3 className="text-[15px] font-bold text-ink">
                {s.spendingTitle}
              </h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
                {s.spendingBody}
              </p>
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

        {/* Money ledger: confirmed payments in, paid bills out */}
        <section
          id="ledger"
          className="mx-auto max-w-6xl scroll-mt-24 px-4 pb-4 sm:px-6"
        >
          <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
              {s.ledgerSection}
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
              {s.ledgerTitle}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-ink-soft">
              {s.ledgerBody}
            </p>

            <dl className="mt-6 grid gap-3 sm:grid-cols-3">
              {[
                {
                  label: s.ledgerYearIncome.replace(
                    "{year}",
                    String(ledger.year),
                  ),
                  value: formatRupees(ledger.yearIncome),
                },
                {
                  label: s.ledgerYearExpense.replace(
                    "{year}",
                    String(ledger.year),
                  ),
                  value: formatRupees(ledger.yearExpense),
                },
                {
                  label: s.ledgerBalance,
                  value: formatRupees(ledger.balance),
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-line bg-paper/70 px-4 py-3"
                >
                  <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                    {item.label}
                  </dt>
                  <dd className="tabular mt-1 text-lg font-extrabold text-ink">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-[11px] text-ink-soft">
              {s.ledgerBalanceHint}
            </p>

            {ledger.isEmpty ? (
              <div className="mt-6 rounded-xl border border-dashed border-line bg-paper/60 p-6 text-center">
                <p className="text-[13px] leading-relaxed text-ink-soft">
                  {s.ledgerEmpty}
                </p>
              </div>
            ) : (
              <details className="mt-6 rounded-xl border border-line bg-paper/30">
                <summary className="flex min-h-11 cursor-pointer items-center px-4 py-3 text-[13px] font-bold text-ink">
                  {s.ledgerShowRows.replace(
                    "{n}",
                    String(
                      ledger.incomeRows.length + ledger.expenseRows.length,
                    ),
                  )}
                </summary>
                <div className="border-t border-line p-4">
                {ledger.incomeRows.length > 0 && (
                  <div id="ledger-in" className="mt-8 scroll-mt-24">
                    <h3 className="text-[15px] font-bold text-ink">
                      {s.ledgerInHeading}
                    </h3>
                    <ul className="mt-3 space-y-2">
                      {ledger.incomeRows.map((row) => {
                        const methodKey =
                          LEDGER_METHOD_KEYS[
                            row.method as keyof typeof LEDGER_METHOD_KEYS
                          ];
                        const methodLabel = methodKey
                          ? s[methodKey]
                          : s.reportMethodOther;
                        return (
                          <li
                            key={row.id}
                            className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-line bg-paper/70 px-4 py-3"
                          >
                            <div className="min-w-0">
                              {row.name && row.url ? (
                                <a
                                  href={row.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="break-words text-[13px] font-bold text-ink hover:text-blood hover:underline"
                                >
                                  {row.name}
                                </a>
                              ) : (
                                <p className="text-[13px] font-bold text-ink">
                                  {row.name ?? s.ledgerAnonymous}
                                </p>
                              )}
                              <p className="mt-0.5 text-[11px] text-ink-soft">
                                {methodLabel} ·{" "}
                                {formatLedgerDate(row.date, s.monthsShort)}
                              </p>
                            </div>
                            <span className="tabular shrink-0 text-[14px] font-extrabold text-ink">
                              {formatRupees(row.amount)}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                {ledger.expenseRows.length > 0 && (
                  <div id="ledger-out" className="mt-8 scroll-mt-24">
                    <h3 className="text-[15px] font-bold text-ink">
                      {s.ledgerOutHeading}
                    </h3>
                    {LEDGER_COST_KINDS.filter((kind) =>
                      ledger.expenseRows.some((row) => row.kind === kind),
                    ).map((kind) => {
                      const kindLabels: Record<LedgerCostKind, string> = {
                        hosting: s.costHostingTitle,
                        messaging: s.costMessagingTitle,
                        domain: s.costDomainTitle,
                        other: s.ledgerCostOther,
                      };
                      return (
                        <div
                          key={kind}
                          id={`ledger-${kind}`}
                          className="mt-4 scroll-mt-24"
                        >
                          <h4 className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink-soft">
                            {kindLabels[kind]}
                          </h4>
                          <ul className="mt-2 space-y-2">
                            {ledger.expenseRows
                              .filter((row) => row.kind === kind)
                              .map((row) => (
                                <li
                                  key={row.id}
                                  className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-line bg-paper/70 px-4 py-3"
                                >
                                  <div className="min-w-0">
                                    <p className="break-words text-[13px] font-bold text-ink">
                                      {row.note ?? kindLabels[kind]}
                                    </p>
                                    <p className="mt-0.5 text-[11px] text-ink-soft">
                                      {formatLedgerDate(row.date, s.monthsShort)}
                                    </p>
                                  </div>
                                  <span className="tabular shrink-0 text-[14px] font-extrabold text-ink">
                                    {formatRupees(row.amount)}
                                  </span>
                                </li>
                              ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                )}
                </div>
              </details>
            )}
          </div>
        </section>

        {/* Direct sponsor: Nepal bank and wallets */}
        <section
          id="ways-to-give"
          className="mx-auto max-w-6xl scroll-mt-24 px-4 pb-4 sm:px-6"
        >
          <div
            id="direct-sponsor"
            className="scroll-mt-24 rounded-2xl border border-line bg-white p-6 sm:p-8"
          >
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
                {s.directSponsorSection}
              </p>
              <span className="rounded-full bg-blood px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                {s.recommended}
              </span>
            </div>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
              {s.directSponsorTitle}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-ink-soft">
              {s.directSponsorBody}
            </p>

            <div className="mt-4 rounded-xl border border-line bg-paper/70 p-4">
              <p className="text-[13px] font-bold text-ink">
                {s.suggestedTitle}
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                {s.suggestedBody}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {SUGGESTED_AMOUNTS.map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => copyAmount(amount)}
                    aria-label={s.amountAria.replace(
                      "{amount}",
                      formatAmount(amount),
                    )}
                    className="tabular inline-flex min-h-11 items-center rounded-lg border border-line-strong bg-white px-4 text-[14px] font-bold text-ink hover:border-ink/30 hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blood"
                  >
                    Rs {formatAmount(amount)}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setOtherOpen((open) => !open);
                    setAmountStatus(null);
                  }}
                  aria-expanded={otherOpen}
                  aria-controls="other-amount"
                  aria-label={s.otherAmountAria}
                  className={
                    "inline-flex min-h-11 items-center rounded-lg border px-4 text-[14px] font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blood " +
                    (otherOpen
                      ? "border-blood bg-blood text-white"
                      : "border-line-strong bg-white text-ink hover:border-ink/30 hover:bg-paper")
                  }
                >
                  {s.otherAmountChip}
                </button>
              </div>
              {otherOpen && (
                <div
                  id="other-amount"
                  className="mt-3 rounded-lg border border-line bg-white p-3"
                >
                  <label
                    htmlFor="other-amount-input"
                    className="block text-[12px] font-semibold text-ink"
                  >
                    {s.otherAmountLabel}
                  </label>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    <input
                      id="other-amount-input"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={otherAmount}
                      onChange={(event) => setOtherAmount(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          void copyOtherAmount();
                        }
                      }}
                      placeholder={s.otherAmountPlaceholder}
                      className="tabular h-11 min-w-0 flex-1 rounded-lg border border-line-strong bg-white px-3 text-[14px] text-ink outline-none placeholder:text-ink-soft focus:border-blood focus:ring-3 focus:ring-blood/15"
                    />
                    <button
                      type="button"
                      onClick={() => void copyOtherAmount()}
                      className="btn min-h-11 bg-ink px-4 text-[13px] text-white hover:bg-ink/90"
                    >
                      {s.otherAmountCopy}
                    </button>
                  </div>
                </div>
              )}
              <p
                aria-live="polite"
                className="mt-2 flex items-center gap-1.5 text-[12px] leading-snug text-ink-soft"
              >
                {amountStatus?.state === "copied" && (
                  <Check className="h-3.5 w-3.5 text-blood" aria-hidden="true" />
                )}
                {!amountStatus
                  ? s.tapAmountToCopy
                  : amountStatus.state === "copied"
                    ? s.amountCopied.replace(
                        "{amount}",
                        formatAmount(amountStatus.amount),
                      )
                    : amountStatus.state === "invalid"
                      ? s.amountInvalid
                      : s.amountCopyFailed}
              </p>
            </div>

            <div className="mt-6 rounded-xl border border-line bg-paper/70 p-4">
              <p className="text-[13px] font-bold text-ink">
                {s.samePhoneTitle}
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                {s.samePhoneBody}
              </p>
            </div>

            <ul className="mt-4 space-y-3">
              {DIRECT_SPONSORS.filter((item) => !item.hidden).map((item) => {
                const isOpen = !!openCards[item.id];
                const copied =
                  copyStatus?.id === item.id && copyStatus.state === "copied";
                const failed =
                  copyStatus?.id === item.id && copyStatus.state === "failed";
                const numberLabel = item.accountNumber
                  ? s.accountNumber
                  : item.mobileNumber
                    ? s.mobileNumber
                    : s.walletNumber;

                return (
                  <li
                    key={item.id}
                    className="overflow-hidden rounded-xl border border-line-strong bg-paper/70"
                  >
                    <h3>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenCards((open) => ({
                            ...open,
                            [item.id]: !open[item.id],
                          }))
                        }
                        aria-expanded={isOpen}
                        aria-controls={`sponsor-${item.id}`}
                        aria-label={`${item.name} — ${
                          isOpen ? s.hideQr : s.showQr
                        }`}
                        className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left hover:bg-white"
                      >
                        {/* White tile: the eSewa mark and its bar sit on white, so
                            the bar fades into the tile instead of stopping at an edge. */}
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white ring-1 ring-line">
                          {/* eslint-disable-next-line @next/next/no-img-element -- small brand mark, no optimisation needed */}
                          <img
                            src={item.iconSrc}
                            alt=""
                            width={96}
                            height={96}
                            aria-hidden="true"
                            className="h-8 w-8 object-contain"
                          />
                        </span>
                        <span className="flex-1 text-[15px] font-bold text-ink">
                          {item.name}
                        </span>
                        <ChevronDown
                          aria-hidden="true"
                          className={
                            "h-4 w-4 shrink-0 text-ink-soft transition-transform " +
                            (isOpen ? "rotate-180" : "")
                          }
                        />
                      </button>
                    </h3>

                    <div
                      id={`sponsor-${item.id}`}
                      hidden={!isOpen}
                      className="border-t border-line px-4 pb-4 pt-4"
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                        <button
                          type="button"
                          onClick={() =>
                            item.payTo && copyNumber(item.id, item.payTo)
                          }
                          onContextMenu={(event) => {
                            if (!item.payTo) return;
                            event.preventDefault();
                            void copyNumber(item.id, item.payTo);
                          }}
                          aria-label={
                            item.payTo
                              ? s.copyQrAria.replace("{method}", item.name)
                              : s.qrAlt.replace("{method}", item.name)
                          }
                          className="block w-full max-w-[240px] shrink-0 select-none overflow-hidden rounded-xl border border-line bg-white p-2 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blood"
                        >
                          <QrImage
                            src={item.qrSrc}
                            srcSet={item.qrSrcSet}
                            alt={s.qrAlt.replace("{method}", item.name)}
                            width={item.width}
                            height={item.height}
                            comingSoon={s.qrPlaceholderTitle}
                            hint={s.qrPlaceholderBody.replace(
                              "{method}",
                              item.name,
                            )}
                          />
                        </button>

                        <div className="min-w-0 flex-1">
                          {item.payTo && (
                            <>
                              <div className="rounded-xl border border-line bg-white p-3">
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      copyNumber(item.id, item.payTo!)
                                    }
                                    className="btn btn-blood min-h-11 px-3 text-[13px]"
                                  >
                                    {copied ? (
                                      <Check className="h-4 w-4" aria-hidden="true" />
                                    ) : (
                                      <Copy className="h-4 w-4" aria-hidden="true" />
                                    )}
                                    {copied ? s.numberCopied : s.copyNumber}
                                  </button>
                                  {item.qrSrc && (
                                    <a
                                      href={item.qrSrc}
                                      download={`ragatlive-${item.id}-qr.webp`}
                                      aria-label={s.saveQrAria.replace(
                                        "{method}",
                                        item.name,
                                      )}
                                      className="btn btn-outline min-h-11 px-3 text-[13px]"
                                    >
                                      <Download
                                        className="h-4 w-4"
                                        aria-hidden="true"
                                      />
                                      {s.saveQr}
                                    </a>
                                  )}
                                </div>
                                <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                                  {numberLabel}
                                </p>
                                <p className="tabular mt-1 text-[13px] font-semibold tracking-wide text-ink-soft">
                                  {maskNumber(item.payTo)}
                                </p>
                                <p className="mt-1 text-[11px] leading-snug text-ink-soft">
                                  {s.numberHidden}
                                </p>
                                <p
                                  aria-live="polite"
                                  className="mt-2 flex items-center gap-1.5 text-[12px] leading-snug text-ink-soft"
                                >
                                  {failed ? s.copyFailed : s.tapQrToCopy}
                                </p>
                              </div>
                              {item.holder && (
                                <p className="mt-2 text-[12px] leading-snug text-ink-soft">
                                  {s.accountHolder.replace(
                                    "{name}",
                                    item.holder,
                                  )}
                                </p>
                              )}
                              {item.bank && (
                                <p className="mt-2 text-[12px] leading-snug text-ink-soft">
                                  {(s.bankName ?? s.bank ?? s.accountBank).replace(
                                    "{name}",
                                    item.bank,
                                  )}
                                </p>
                              )}
                            </>
                          )}
                          <p className="mt-2 text-[12px] leading-relaxed text-ink-soft">
                            {s.scanQr.replace("{method}", item.name)}
                          </p>
                          {item.webUrl && (
                            <a
                              href={item.webUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn mt-3 min-h-11 bg-ink px-3 text-[13px] text-white hover:bg-ink/90"
                            >
                              <ExternalLink className="h-4 w-4 text-red-300" />
                              {s.openApp.replace("{method}", item.name)}
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <details
              id="report-payment"
              className="mt-6 scroll-mt-24 rounded-xl border border-line bg-paper/70"
            >
              <summary className="flex min-h-11 cursor-pointer items-center px-4 py-3 text-[13px] font-bold text-ink sm:px-5">
                {s.thanksTitle}
              </summary>
              <div className="border-t border-line px-4 pb-4 pt-3 sm:px-5">
                <p className="text-[12px] leading-relaxed text-ink-soft">
                  {s.thanksBody}
                </p>
                <SponsorReportForm />
                <a
                  href={`${REPO_URL}/issues/new?template=sponsorship.yml`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-[12px] font-semibold text-blood hover:underline"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  {s.thanksCta}
                </a>
              </div>
            </details>

            <p
              id="qr-safety"
              className="mt-4 scroll-mt-24 text-[12px] text-ink-soft"
            >
              {s.qrSafety}{" "}
              <a
                href="#direct-sponsor"
                className="font-semibold text-blood hover:underline"
              >
                {s.directSponsorSection}
              </a>
            </p>
            <Link
              href="/sponsor-poster"
              className="mt-3 inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-blood hover:underline"
            >
              {t.sponsorPoster.link} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>

        {/* Business sponsorship */}
        <section
          id="business-sponsor"
          className="mx-auto max-w-6xl scroll-mt-24 px-4 pb-4 sm:px-6"
        >
          <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
              {s.businessSponsorTitle}
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
              {s.businessSponsorTitle}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-ink-soft">
              {s.businessSponsorBody}
            </p>

            {BUSINESS_SPONSORS.length > 0 && (
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {BUSINESS_SPONSORS.map((sponsor: BusinessSponsor) => (
                  <li
                    key={sponsor.name}
                    className="flex items-center gap-3 rounded-xl border border-line bg-paper/70 p-4"
                  >
                    {sponsor.logoSrc && (
                      /* eslint-disable-next-line @next/next/no-img-element -- small sponsor logo */
                      <img
                        src={sponsor.logoSrc}
                        alt={sponsor.name}
                        width={48}
                        height={48}
                        className="h-12 w-12 object-contain"
                      />
                    )}
                    <div className="min-w-0">
                      {sponsor.url ? (
                        <a
                          href={sponsor.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[14px] font-bold text-ink hover:text-blood"
                        >
                          {sponsor.name}
                        </a>
                      ) : (
                        <p className="text-[14px] font-bold text-ink">
                          {sponsor.name}
                        </p>
                      )}
                      {sponsor.line && (
                        <p className="mt-1 text-[12px] text-ink-soft">
                          {sponsor.line}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-line bg-paper/70 p-5">
                <h3 className="text-[15px] font-bold text-ink">
                  {s.businessSponsorGets}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
                  {s.businessSponsorGetsBody}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-paper/70 p-5">
                <h3 className="text-[15px] font-bold text-ink">
                  {s.businessSponsorNot}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
                  {s.businessSponsorNotBody}
                </p>
              </div>
            </div>

            <p className="mt-6 text-[13px] text-ink-soft">
              {s.businessSponsorContact}
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              <a
                href={`${REPO_URL}/issues/new?title=Sponsorship%20offer`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn min-h-11 bg-ink px-4 text-[13px] text-white hover:bg-ink/90"
              >
                {s.businessSponsorContact}
              </a>
              <a
                href={`${REPO_URL}/blob/main/docs/team.md#business-sponsorship`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn min-h-11 border border-line-strong bg-paper px-4 text-[13px] text-ink hover:border-ink/30 hover:bg-white"
              >
                {s.businessSponsorAgreement}
              </a>
            </div>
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

            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {DONATION_LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-xl border border-line-strong bg-paper/70 p-5 transition-colors hover:border-ink/30"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-[15px] font-bold text-ink">{link.label}</h3>
                    </div>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
                      {s[link.descKey]}
                    </p>
                    <span className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-blood">
                      {s.donateCta} <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </a>
                </li>
              ))}
            </ul>

            <div className="mt-6 rounded-xl border border-line bg-paper/70 p-4">
              <p className="text-[13px] font-bold text-ink">{s.monthlyTitle}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                {s.monthlyBody}
              </p>
              <button
                type="button"
                onClick={() => void downloadMonthlyReminder()}
                className="btn mt-3 min-h-11 bg-ink px-4 text-[13px] text-white hover:bg-ink/90"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                {s.monthlyReminderButton ??
                  s.monthlyReminder ??
                  s.remindMeMonthly ??
                  s.reminderButton ??
                  "Remind me every month"}
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-line bg-paper/70 p-4">
              <p className="text-[13px] font-bold text-ink">
                {s.orgStatusTitle}
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                {s.orgStatusBody}
              </p>
            </div>

            <p className="mt-4 text-[12px] text-ink-soft">
              {s.afterDonating}
            </p>
          </div>
        </section>

        {/* Ways to help without money */}
        <section
          id="ways-to-help"
          className="mx-auto max-w-6xl px-4 pb-4 sm:px-6"
        >
          <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
              {s.waysToHelpSection}
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
              {s.waysToHelpTitle}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-ink-soft">
              {s.waysToHelpBody}
            </p>

            <ul className="mt-6 grid gap-3 md:grid-cols-3">
              <li className="rounded-xl border border-line-strong bg-paper/70 p-5">
                <Share2 className="h-5 w-5 text-blood" aria-hidden="true" />
                <h3 className="mt-3 text-[15px] font-bold text-ink">
                  {s.helpShareTitle}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
                  {s.helpShareBody}
                </p>
                <Link
                  href="#share"
                  className="mt-3 inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-blood hover:underline"
                >
                  {s.helpShareCta} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </li>
              <li className="rounded-xl border border-line-strong bg-paper/70 p-5">
                <Languages className="h-5 w-5 text-blood" aria-hidden="true" />
                <h3 className="mt-3 text-[15px] font-bold text-ink">
                  {s.helpTranslateTitle}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
                  {s.helpTranslateBody}
                </p>
                <Link
                  href="/contributors"
                  className="mt-3 inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-blood hover:underline"
                >
                  {s.helpTranslateCta} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </li>
              <li className="rounded-xl border border-line-strong bg-paper/70 p-5">
                <Flag className="h-5 w-5 text-blood" aria-hidden="true" />
                <h3 className="mt-3 text-[15px] font-bold text-ink">
                  {s.helpReportTitle}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
                  {s.helpReportBody}
                </p>
                <Link
                  href="/blood-banks"
                  className="mt-3 inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-blood hover:underline"
                >
                  {s.helpReportCta} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </li>
            </ul>
          </div>
        </section>

        {/* Ways to help without money */}
        <section
          id="ways-to-help"
          className="mx-auto max-w-6xl px-4 pb-4 sm:px-6"
        >
          <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
              {s.waysToHelpSection}
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
              {s.waysToHelpTitle}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-ink-soft">
              {s.waysToHelpBody}
            </p>

            <ul className="mt-6 grid gap-3 md:grid-cols-3">
              <li className="rounded-xl border border-line-strong bg-paper/70 p-5">
                <Share2 className="h-5 w-5 text-blood" aria-hidden="true" />
                <h3 className="mt-3 text-[15px] font-bold text-ink">
                  {s.helpShareTitle}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
                  {s.helpShareBody}
                </p>
                <Link
                  href="#share"
                  className="mt-3 inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-blood hover:underline"
                >
                  {s.helpShareCta} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </li>
              <li className="rounded-xl border border-line-strong bg-paper/70 p-5">
                <Languages className="h-5 w-5 text-blood" aria-hidden="true" />
                <h3 className="mt-3 text-[15px] font-bold text-ink">
                  {s.helpTranslateTitle}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
                  {s.helpTranslateBody}
                </p>
                <a
                  href={`${REPO_URL}/blob/main/docs/adding-a-language.md`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-blood hover:underline"
                >
                  {s.helpTranslateCta} <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </li>
              <li className="rounded-xl border border-line-strong bg-paper/70 p-5">
                <Flag className="h-5 w-5 text-blood" aria-hidden="true" />
                <h3 className="mt-3 text-[15px] font-bold text-ink">
                  {s.helpReportTitle}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
                  {s.helpReportBody}
                </p>
                <a
                  href={`${REPO_URL}/issues/new`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-blood hover:underline"
                >
                  {s.helpReportCta} <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </li>
            </ul>
          </div>
        </section>

        {/* Share */}
        <section
          id="share"
          className="mx-auto max-w-6xl scroll-mt-24 px-4 pb-4 sm:px-6"
        >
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
              {shareLinks.map((link) => (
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
              <CopyLinkButton url={shareUrl} />
            </div>
          </div>
        </section>

        {/* Supporters */}
        <section
          id="supporters"
          className="mx-auto max-w-6xl scroll-mt-24 px-4 pb-16 sm:px-6"
        >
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

            <div className="mt-5 rounded-xl border border-line bg-paper/70 p-4 sm:p-5">
              <p className="text-[12px] font-bold text-ink">{s.tiersTitle}</p>
              <dl className="mt-3 grid gap-2 sm:grid-cols-2">
                {TIER_BANDS.map((band) => (
                  <div
                    key={band.tier}
                    className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-line bg-white px-3 py-2"
                  >
                    <dt>
                      <span
                        className={
                          "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide " +
                          SUPPORTER_TIERS[band.tier].color
                        }
                      >
                        {tierLabels[band.tier]}
                      </span>
                    </dt>
                    <dd className="tabular text-[12px] font-semibold text-ink">
                      {tierBandLabel(band)}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
                {s.tiersNote}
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
                          {tierLabels[s2.tier]}
                        </span>
                      </div>
                      <p className="mt-2 text-[11px] text-ink-soft">
                        {s.monthsShort[new Date(s2.date).getMonth()]}{" "}
                        {new Date(s2.date).getFullYear()}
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

            <details
              id="name-request"
              className="mt-4 scroll-mt-24 rounded-xl border border-line bg-paper/70 p-4 sm:p-5"
            >
              <summary className="flex min-h-11 cursor-pointer items-center text-[13px] font-semibold text-ink">
                {s.nameRequestTitle}
              </summary>
              <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-ink-soft">
                {s.nameRequestBody}
              </p>
              <SupporterNameRequestForm />
            </details>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
