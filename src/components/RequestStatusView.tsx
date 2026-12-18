"use client";

import Link from "next/link";
import { formatPlace } from "@/shared/place";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  Droplet,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  Share2,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { detectPackForPhone } from "@/data/countries";
import { compatibleDonorGroups } from "@/shared/blood-logic";
import { requestTrust } from "@/shared/trust";
import {
  bloodComponentLabel,
  fill,
  relativeTime,
  translateServerMessage,
} from "@/shared/i18n";
import type { PublicRequest } from "@/shared/types";
import {
  cn,
  formatExpiryTime,
  hoursLeft,
  waChatLink,
  waShareLink,
} from "@/shared/utils";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AbuseReport } from "./AbuseReport";
import { BloodBadge } from "./BloodBadge";
import { CountryMapSvg } from "./CountryMapSvg";
import { useLang } from "./LanguageProvider";
import { EmergencyFallbackNote } from "./EmergencyFallbackNote";
import { EASE } from "./Motion";
import { StatusPill, UrgencyPill } from "./StatusPill";
import { useToast } from "./Toast";
import {
  loadPosterToken,
  savePosterToken,
} from "@/features/requests/poster-access";

function prettyPhone(phone: string) {
  const pack = detectPackForPhone(phone);
  if (!pack) return phone;
  const digits = phone.replace(/\D/g, "");
  const { callingCode, nationalLength } = pack.phone;
  if (digits.length !== callingCode.length + nationalLength) return phone;
  const local = digits.slice(callingCode.length);
  return `+${callingCode} ${local.slice(0, 3)}-${local.slice(3, 6)}-${local.slice(6)}`;
}

export function RequestStatusView({
  initialRequest,
  justCreated = false,
  whatsappHref,
  contactPhoneFull,
}: {
  initialRequest: PublicRequest;
  justCreated?: boolean;
  whatsappHref?: string | null;
  contactPhoneFull?: string | null;
}) {
  const [request, setRequest] = useState(initialRequest);
  const [now, setNow] = useState(Date.now());
  const [copied, setCopied] = useState(false);
  const [showNewBadge, setShowNewBadge] = useState(justCreated);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [closeToken, setCloseToken] = useState("");
  const [manageUnits, setManageUnits] = useState<number>(0);
  const [manageArranged, setManageArranged] = useState<number>(0);
  const [manageError, setManageError] = useState<string | null>(null);
  const [manageBusy, setManageBusy] = useState(false);
  const [manageMessage, setManageMessage] = useState<string | null>(null);
  const [donorPhoneInput, setDonorPhoneInput] = useState("");
  const [offerOpen, setOfferOpen] = useState(false);
  const [offerName, setOfferName] = useState("");
  const [offerEta, setOfferEta] = useState(60);
  const [offerStatus, setOfferStatus] = useState<"idle" | "submitting" | "done" | "error">("idle");
  const [offerError, setOfferError] = useState<string | null>(null);
  const [markError, setMarkError] = useState<string | null>(null);
  const [marking, setMarking] = useState(false);
  const [justFulfilled, setJustFulfilled] = useState(false);
  const [verifyOfferHidden, setVerifyOfferHidden] = useState(false);
  const [verifyPhoneOpen, setVerifyPhoneOpen] = useState(false);
  const [verifyOtpCode, setVerifyOtpCode] = useState("");
  const [verifyOtpError, setVerifyOtpError] = useState<string | null>(null);
  const [verifySending, setVerifySending] = useState(false);
  const [verifyChecking, setVerifyChecking] = useState(false);
  const [secondsAgo, setSecondsAgo] = useState(0);
  const [alerts, setAlerts] = useState<{
    tracked: number;
    sent: number;
    delivered: number;
    read: number;
    failed: number;
    pending: number;
    byChannel?: Partial<
      Record<
        "WHATSAPP" | "TELEGRAM" | "DISCORD",
        { tracked: number; sent: number; failed: number; pending: number }
      >
    >;
  } | null>(null);

  const [origin, setOrigin] = useState("");
  // Public share link. The private close token must never appear here.
  const shareUrl = `${origin}/r/${request.shortCode}`;

  async function submitOffer(event: React.FormEvent) {
    event.preventDefault();
    setOfferStatus("submitting");
    setOfferError(null);
    try {
      const res = await fetch(`/api/requests/${request.shortCode}/offers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ donorName: offerName, etaMinutes: offerEta }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setOfferError(data.error ?? "Could not send your offer.");
        setOfferStatus("error");
        return;
      }
      setOfferStatus("done");
      setOfferOpen(false);
      // Refresh the request so the donor count updates immediately.
      try {
        const refresh = await fetch(`/api/requests/${request.shortCode}`, {
          cache: "no-store",
        });
        if (refresh.ok) {
          const payload = (await refresh.json()) as { request: typeof request };
          if (payload.request) setRequest(payload.request);
        }
      } catch {
        /* keep current state */
      }
    } catch {
      setOfferError("Could not send your offer.");
      setOfferStatus("error");
    }
  }

  async function manageAction(payload: Record<string, unknown>) {
    if (!closeToken) return;
    setManageBusy(true);
    setManageError(null);
    setManageMessage(null);
    try {
      const res = await fetch(`/api/requests/${request.shortCode}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, closeToken }),
      });
      const data = (await res.json()) as {
        error?: string;
        request?: typeof request;
      };
      if (!res.ok || !data.request) {
        setManageError(data.error ?? "Could not update this request.");
        return;
      }
      setRequest(data.request);
      setManageMessage("Updated.");
    } catch {
      setManageError("Could not update this request.");
    } finally {
      setManageBusy(false);
    }
  }

  const isActive = request.status === "ACTIVE";
  const trust = requestTrust(request);
  const alertsDelivered = alerts
    ? alerts.sent + alerts.delivered + alerts.read
    : 0;
  const hasAlertRows = alerts
    ? alerts.tracked > 0 ||
      alerts.failed > 0 ||
      alerts.pending > 0 ||
      alertsDelivered > 0
    : false;
  const showAlertBanner =
    isActive &&
    !!alerts &&
    (!hasAlertRows || (alerts.failed > 0 && alertsDelivered === 0));
  const reduce = useReducedMotion();
  const { lang, t } = useLang();
  const { showToast } = useToast();

  useEffect(() => {
    setOrigin(window.location.origin);
    const token = new URLSearchParams(window.location.search).get("token");
    if (token) {
      savePosterToken(window.sessionStorage, request.shortCode, token);
      setCloseToken(token);
    } else {
      const stored = loadPosterToken(window.sessionStorage, request.shortCode);
      if (stored) setCloseToken(stored);
    }
  }, [request.shortCode]);

  useEffect(() => {
    setManageUnits(request.unitsNeeded);
    setManageArranged(request.unitsArranged ?? 0);
  }, [request.unitsNeeded, request.unitsArranged]);

  useEffect(() => {
    if (!showNewBadge) return;
    const timer = setTimeout(() => setShowNewBadge(false), 12_000);
    return () => clearTimeout(timer);
  }, [showNewBadge]);

  useEffect(() => {
    let cancelled = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let eventSource: EventSource | null = null;

    async function poll() {
      try {
        const res = await fetch(`/api/requests/${request.shortCode}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          request: PublicRequest;
          alerts?: {
            tracked: number;
            sent: number;
            delivered: number;
            read: number;
            failed: number;
            pending: number;
          } | null;
        };
        if (cancelled) return;
        setRequest(data.request);
        setAlerts(data.alerts ?? null);
        setNow(Date.now());
        setSecondsAgo(0);
      } catch {
        /* offline: keep showing last state */
      }
    }

    if (typeof EventSource !== "undefined") {
      try {
        eventSource = new EventSource(
          `/api/requests/${request.shortCode}/stream`,
        );
        eventSource.addEventListener("update", (event) => {
          if (cancelled) return;
          try {
            const data = JSON.parse((event as MessageEvent).data) as {
              request: PublicRequest;
              alerts?: {
                tracked: number;
                sent: number;
                delivered: number;
                read: number;
                failed: number;
                pending: number;
              } | null;
            };
            setRequest(data.request);
            setAlerts(data.alerts ?? null);
            setNow(Date.now());
            setSecondsAgo(0);
          } catch {
            /* ignore malformed event */
          }
        });
        eventSource.onerror = () => {
          if (cancelled) return;
          if (eventSource) {
            eventSource.close();
            eventSource = null;
          }
          if (!pollTimer) {
            pollTimer = setInterval(poll, 5000);
            void poll();
          }
        };
      } catch {
        pollTimer = setInterval(poll, 5000);
      }
    } else {
      pollTimer = setInterval(poll, 5000);
    }

    const safetyTimer = setInterval(poll, 15000);

    const secondTimer = setInterval(() => {
      setSecondsAgo((value) => value + 1);
      setNow(Date.now());
    }, 1000);
    return () => {
      cancelled = true;
      if (eventSource) eventSource.close();
      if (pollTimer) clearInterval(pollTimer);
      clearInterval(safetyTimer);
      clearInterval(secondTimer);
    };
  }, [request.shortCode]);

  const componentWord =
    request.component === "PLATELETS"
      ? "platelets"
      : request.component === "PLASMA"
        ? "plasma"
        : "blood";
  const shareText = isActive
    ? `🚨 ${request.urgency} — ${request.bloodGroup} ${componentWord} needed in ${request.city}\n` +
      `${request.unitsNeeded} unit${request.unitsNeeded > 1 ? "s" : ""} at ${request.hospitalName}, ${formatPlace(request.city, request.district)}\n` +
      `Live status & contact: ${shareUrl}\nPlease forward this to your groups.`
    : `✅ ${request.shortCode} — the ${request.bloodGroup} ${componentWord} request at ${request.hospitalName}, ${request.city} is ${request.status.toLowerCase()}.\n${shareUrl}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setMarkError("Copy failed — long-press the link to copy it.");
    }
  }

  async function markFulfilled(event: React.FormEvent) {
    event.preventDefault();
    setMarkError(null);
    setMarking(true);
    try {
      const res = await fetch(`/api/requests/${request.shortCode}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "FULFILLED", closeToken }),
      });
      const data = (await res.json()) as {
        request?: PublicRequest;
        error?: string;
      };
      if (!res.ok || !data.request) {
        setMarkError(data.error ?? "Could not update the request.");
        return;
      }
      setRequest(data.request);
      setVerifyOpen(false);
      setJustFulfilled(true);
      showToast({
        title: t.toast.fulfilledTitle,
        description: t.toast.fulfilledBody,
        variant: "success",
      });
    } catch {
      setMarkError("Network error — try again.");
    } finally {
      setMarking(false);
    }
  }

  async function sendVerifyOtp() {
    if (!contactPhoneFull) return;
    setVerifyOtpError(null);
    setVerifySending(true);
    try {
      const res = await fetch("/api/verify/phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: contactPhoneFull }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setVerifyOtpError(
          translateServerMessage(lang, data.error ?? t.common.verificationFailed),
        );
        return;
      }
      setVerifyPhoneOpen(true);
    } catch {
      setVerifyOtpError(t.requestForm.errNetwork);
    } finally {
      setVerifySending(false);
    }
  }

  async function confirmVerifyOtp() {
    if (!contactPhoneFull) return;
    setVerifyOtpError(null);
    if (!/^\d{6}$/.test(verifyOtpCode.trim())) {
      setVerifyOtpError(t.common.otpCodeError);
      return;
    }
    setVerifyChecking(true);
    try {
      const res = await fetch("/api/verify/phone/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: contactPhoneFull, code: verifyOtpCode }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setVerifyOtpError(
          translateServerMessage(lang, data.error ?? t.common.verificationFailed),
        );
        return;
      }
      const stamp = await fetch(`/api/requests/${request.shortCode}/verify-phone`, {
        method: "POST",
      });
      const stamped = (await stamp.json()) as {
        request?: typeof request;
        error?: string;
      };
      if (!stamp.ok || !stamped.request) {
        setVerifyOtpError(
          translateServerMessage(lang, stamped.error ?? t.common.verificationFailed),
        );
        return;
      }
      setRequest(stamped.request);
      setVerifyPhoneOpen(false);
      setVerifyOtpCode("");
      setVerifyOfferHidden(true);
    } catch {
      setVerifyOtpError(t.requestForm.errNetwork);
    } finally {
      setVerifyChecking(false);
    }
  }

  const expired = request.status === "EXPIRED";
  const fulfilled = request.status === "FULFILLED";
  const cancelled = request.status === "CANCELLED";
  const showVerifyPhoneOffer =
    isActive &&
    !request.phoneVerified &&
    !verifyOfferHidden &&
    Boolean(contactPhoneFull) &&
    (justCreated || Boolean(closeToken));

  const banner = isActive
    ? {
        wrapper: "border-blood-dark bg-gradient-to-br from-blood to-blood-dark text-white",
        icon: <span className="live-dot text-white" />,
        title: "Blood still needed",
        subtitle: `${request.urgency === "CRITICAL" ? "Critical case" : "Open request"} · ${fill(t.card.expiresIn, { n: hoursLeft(request.expiresAt, now) })} (${formatExpiryTime(request.expiresAt, lang)})`,
      }
    : fulfilled
      ? {
          wrapper: "border-safe bg-gradient-to-br from-safe to-[#145435] text-white",
          icon: <CheckCircle2 className="h-4 w-4" />,
          title: "Request fulfilled",
          subtitle: "Contact number hidden · donor alerts stopped",
        }
      : cancelled
        ? {
            wrapper: "border-ink bg-ink text-white",
            icon: <Lock className="h-4 w-4" />,
            title: "Request cancelled",
            subtitle: "This request is no longer open",
          }
        : {
            wrapper: "border-[#43383b] bg-[#43383b] text-white",
            icon: <Clock className="h-4 w-4" />,
            title: "Request expired",
            subtitle: "This request passed its 24-hour window",
          };

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-4xl px-4 py-6 pb-20 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-medium text-ink-soft transition hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" /> Live board
        </Link>
        <div className="flex items-center gap-2 text-[11px] text-ink-soft">
          <span
            className={cn(
              "live-dot",
              isActive ? "text-safe" : "text-ink-soft",
            )}
          />
          {fill(isActive ? t.time.checkedLive : t.time.checkedClosed, {
            n: secondsAgo,
          })}
          <span className="hidden font-mono text-ink-soft sm:inline">
            /r/{request.shortCode}
          </span>
        </div>
      </div>

      <EmergencyFallbackNote className="mt-4" />

      <AnimatePresence initial={false}>
        {showNewBadge && (
          <motion.div
            key="new-badge"
            initial={{ opacity: 0, y: -10, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -10, height: 0 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="mt-4 flex items-start gap-3 rounded-xl border border-safe/25 bg-safe-soft p-3.5 text-[13px] text-ink">
              <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-safe" />
              <div className="flex-1">
                <strong className="font-bold">Your request is live.</strong> Share
                the link below in your WhatsApp groups — it updates
                automatically.
              </div>
              <button
                type="button"
                onClick={() => setShowNewBadge(false)}
                className="text-safe hover:text-ink"
                aria-label="Dismiss"
              >
                ✕
              </button>
            </div>
          </motion.div>
        )}

        {justFulfilled && (
          <motion.div
            key="fulfilled-badge"
            initial={{ opacity: 0, y: -10, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -10, height: 0 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-safe/25 bg-safe-soft p-3.5 text-[13px] text-ink">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-safe" />
              <p>
                Marked fulfilled. The board and every shared link now show{" "}
                <strong>FULFILLED</strong>, and the contact number is hidden.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {showVerifyPhoneOffer && (
        <section className="mt-4 rounded-xl border border-safe/25 bg-safe-soft p-4">
          <div className="flex items-start gap-3">
            <ShieldCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-safe"
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-bold text-ink">
                {t.requestStatus.verifyPhoneTitle}
              </p>
              <p className="mt-0.5 text-[12px] leading-relaxed text-ink-soft">
                {t.requestStatus.verifyPhoneBody}
              </p>
              {verifyPhoneOpen ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    inputMode="numeric"
                    maxLength={6}
                    value={verifyOtpCode}
                    onChange={(e) =>
                      setVerifyOtpCode(
                        e.target.value.replace(/\D/g, "").slice(0, 6),
                      )
                    }
                    placeholder={t.common.otpCode}
                    aria-label={t.common.otpCode}
                    className="h-11 w-28 rounded-lg border border-line-strong bg-white px-2 text-[13px] outline-none focus:border-blood"
                  />
                  <button
                    type="button"
                    onClick={confirmVerifyOtp}
                    disabled={verifyChecking}
                    className="btn btn-blood min-h-11 px-4 text-[13px] disabled:opacity-60"
                  >
                    {verifyChecking ? t.common.verifying : t.common.verify}
                  </button>
                  <button
                    type="button"
                    onClick={sendVerifyOtp}
                    disabled={verifySending}
                    className="inline-flex min-h-11 items-center text-[11px] font-semibold text-ink-soft underline disabled:opacity-60"
                  >
                    {verifySending ? t.common.sending : t.common.resend}
                  </button>
                </div>
              ) : (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={sendVerifyOtp}
                    disabled={verifySending}
                    className="btn btn-outline min-h-11 px-4 text-[13px] disabled:opacity-60"
                  >
                    {verifySending
                      ? t.common.sending
                      : t.requestStatus.verifyPhoneSend}
                  </button>
                  <button
                    type="button"
                    onClick={() => setVerifyOfferHidden(true)}
                    className="inline-flex min-h-11 items-center px-2 text-[12px] font-semibold text-ink-soft underline"
                  >
                    {t.requestStatus.verifyPhoneSkip}
                  </button>
                </div>
              )}
              {verifyOtpError && (
                <p className="mt-1.5 text-[11px] font-medium text-blood">
                  {verifyOtpError}
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Status banner */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.section
          key={request.status}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.35, ease: EASE }}
          className={cn(
            "mt-4 overflow-hidden rounded-2xl border p-5 shadow-[0_18px_40px_-30px_rgba(15,23,42,0.6)] sm:p-6",
            banner.wrapper,
          )}
        >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid h-8 w-8 place-items-center rounded-full bg-white/15">
              {banner.icon}
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/90">
                Request {request.shortCode}
              </p>
              <h1 className="mt-0.5 text-xl font-extrabold leading-tight sm:text-2xl">
                {banner.title}
              </h1>
              <p className="mt-1 text-[13px] text-white/95">{banner.subtitle}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {request.urgency === "CRITICAL" ? (
              <span
                role="status"
                aria-label="Urgent critical blood request"
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-bold shadow-sm",
                  isActive
                    ? "border-amber-200 bg-amber-300 text-ink"
                    : "border-white bg-white text-ink",
                )}
              >
                <TriangleAlert className="h-3.5 w-3.5 shrink-0 text-ink" aria-hidden />
                {lang === "ne" ? t.card.urgencyUrgent : "Urgent"}
              </span>
            ) : (
              <UrgencyPill urgency={request.urgency} tone="onDark" />
            )}
            <StatusPill status={request.status} tone="onDark" />
          </div>
        </div>

        {isActive && (
          <div className="mt-4">
            <div className="h-1.5 overflow-hidden rounded-full bg-white/25">
              <motion.div
                initial={{ width: 0 }}
                animate={{
                  width: `${Math.min(
                    100,
                    Math.max(3, (hoursLeft(request.expiresAt, now) / 24) * 100),
                  )}%`,
                }}
                transition={{ duration: 0.9, ease: EASE }}
                className="h-full rounded-full bg-white/90"
              />
            </div>
            <p className="mt-1.5 text-[10px] font-medium uppercase tracking-[0.1em] text-white/90">
              Time left in the 24-hour window
            </p>
          </div>
        )}
        </motion.section>
      </AnimatePresence>

      <div className="mt-4 grid gap-4 [&>*]:min-w-0 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
        {/* Main detail */}
        <section className="card p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <div className="flex flex-col items-center gap-1.5">
              <BloodBadge
                group={request.bloodGroup}
                size="lg"
                muted={!isActive}
              />
              <span className="text-[10px] font-semibold uppercase tracking-wide text-ink-soft">
                needed
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-extrabold leading-snug text-ink sm:text-xl">
                {request.hospitalName}
                {trust.hospitalVerified && (
                  <span
                    className="ml-2 inline-flex items-center gap-1 rounded-full border border-line bg-paper px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-soft align-middle"
                    title={t.card.hospitalListedHint}
                    aria-label={`${t.card.hospitalListed}. ${t.card.hospitalListedHint}`}
                  >
                    {t.card.hospitalListed}
                  </span>
                )}
                {trust.requesterVerified ? (
                  <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-urgent/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-urgent align-middle">
                    {t.common.phoneVerified}
                  </span>
                ) : (
                  <span className="ml-2 inline-flex items-center gap-1 rounded-full border border-line bg-paper px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-soft align-middle">
                    {t.common.phoneUnverified}
                  </span>
                )}
                {trust.isUnverified && (
                  <span
                    className="ml-2 inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-950 align-middle"
                    title={t.common.requestUnverifiedHint}
                    aria-label={`${t.common.requestUnverified}. ${t.common.requestUnverifiedHint}`}
                  >
                    {t.common.requestUnverified}
                  </span>
                )}
              </h2>
              <p className="mt-1 flex items-center gap-1.5 text-[13px] text-ink-soft">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-ink-soft" />
                {formatPlace(request.city, request.district)}
              </p>
              <div className="mt-3 flex flex-wrap gap-2 text-[12px]">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper px-2.5 py-1 font-semibold text-ink">
                  <Droplet className="h-3.5 w-3.5 text-blood" />
                  {request.unitsNeeded} unit{request.unitsNeeded > 1 ? "s" : ""}
                  { (request.unitsArranged ?? 0) > 0
                    ? ` (${request.unitsArranged} arranged)`
                    : "" }
                </span>
                {request.component && request.component !== "WHOLE_BLOOD" && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper px-2.5 py-1 font-semibold text-ink">
                    {bloodComponentLabel(t, request.component)}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper px-2.5 py-1 text-ink-soft">
                  <Clock className="h-3.5 w-3.5" />
                  {relativeTime(lang, request.createdAt, now, t)}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper px-2.5 py-1 text-ink-soft">
                  via {request.source === "WHATSAPP" ? "WhatsApp" : "Web"}
                </span>
              </div>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 text-[13px]">
            {request.patientName && (
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-wide text-ink-soft">
                  Patient
                </dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {request.patientName}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-wide text-ink-soft">
                Compatible donors
              </dt>
              <dd className="mt-1 flex flex-wrap gap-1">
                {compatibleDonorGroups(request.bloodGroup).map((group) => (
                  <span
                    key={group}
                    className="rounded-md border border-line bg-paper px-1.5 py-0.5 text-[11px] font-bold text-ink-soft"
                  >
                    {group}
                  </span>
                ))}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-wide text-ink-soft">
                {fulfilled ? "Fulfilled" : "Window"}
              </dt>
              <dd className="mt-0.5 font-medium text-ink">
                {fulfilled && request.fulfilledAt
                  ? relativeTime(lang, request.fulfilledAt, now, t)
                  : isActive
                    ? `${fill(t.card.expiresIn, { n: hoursLeft(request.expiresAt, now) })} (${formatExpiryTime(request.expiresAt, lang)})`
                    : "24h window closed"}
              </dd>
            </div>
          </dl>

          {request.notes && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[13px] leading-relaxed text-amber-950">
              <span className="font-bold">Note from the family: </span>
              {request.notes}
            </div>
          )}

          {request.respondedDonors > 0 && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-safe/25 bg-safe-soft px-3.5 py-3 text-[13px] text-ink">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-safe" />
              <span>
                <strong className="font-bold">
                  {request.respondedDonors} donor
                  {request.respondedDonors === 1 ? "" : "s"}
                </strong>{" "}
                {request.respondedDonors === 1 ? "has" : "have"} offered to donate
                and the family has been notified.
              </span>
            </div>
          )}

          {showAlertBanner && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[13px] text-amber-950">
              <TriangleAlert className="h-4 w-4 shrink-0 text-amber-700" />
              <span>
                {!hasAlertRows
                  ? "No matching donors were alerted for this request yet. Share the link so more people see it."
                  : "Donor alerts have not been delivered yet; the system is retrying."}
              </span>
            </div>
          )}

          {isActive && alerts && hasAlertRows && !showAlertBanner && (
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line bg-paper px-3.5 py-3 text-[12px] text-ink-soft">
              <span className="inline-flex items-center gap-1.5 font-bold text-ink">
                <MessageCircle className="h-4 w-4 text-safe" />
                {alertsDelivered} donor{alertsDelivered === 1 ? "" : "s"} alerted
              </span>
              {alerts.pending > 0 && <span>{alerts.pending} pending</span>}
              {alerts.failed > 0 && (
                <span className="text-blood">{alerts.failed} failed</span>
              )}
              {alerts.byChannel && (
                <span className="flex flex-wrap gap-2">
                  {(["WHATSAPP", "TELEGRAM", "DISCORD"] as const).map((channel) => {
                    const counts = alerts.byChannel?.[channel];
                    if (
                      !counts ||
                      counts.tracked === 0 &&
                      counts.sent === 0 &&
                      counts.failed === 0 &&
                      counts.pending === 0
                    ) {
                      return null;
                    }
                    return (
                      <span key={channel}>
                        {channel}: {counts.sent} sent, {counts.failed} failed, {counts.pending} pending
                      </span>
                    );
                  })}
                </span>
              )}
              <span>Updates live as donors reply.</span>
            </div>
          )}

          {/* Contact */}
          <div className="mt-5 rounded-xl border border-line bg-paper p-4">
            {isActive && request.contactPhone ? (
              <>
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                  Call the family
                </p>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xl font-extrabold tracking-tight text-ink">
                    {request.contactPhone}
                  </p>
                  <div className="flex gap-2">
                    <a
                      href={`tel:${contactPhoneFull ?? request.contactPhone}`}
                      className="btn btn-blood min-h-11 px-4 text-[13px]"
                    >
                      <Phone className="h-4 w-4" /> Call
                    </a>
                    <a
                      href={waChatLink(
                        contactPhoneFull ?? request.contactPhone,
                        `Namaste, I saw the ${request.bloodGroup} blood request ${request.shortCode} at ${request.hospitalName} on RagatLive. I may be able to donate.`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline min-h-11 px-4 text-[13px]"
                    >
                      <MessageCircle className="h-4 w-4 text-safe" /> WhatsApp
                    </a>
                  </div>
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-[11px] text-ink-soft">
                  <ShieldCheck className="h-3.5 w-3.5 text-safe" />
                  Shown only while the request is active. Hidden automatically
                  after 24h or when fulfilled.
                </p>
              </>
            ) : (
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-white text-ink-soft shadow-sm">
                  <Lock className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[13px] font-bold text-ink">
                    Contact number hidden
                  </p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-ink-soft">
                    {fulfilled
                      ? "Blood was arranged. The family's number has been removed from this page and from the public board."
                      : "This request is no longer active, so the number is no longer public."}
                  </p>

                </div>
              </div>
            )}
          </div>
          {isActive && (
            <div className="mt-4 rounded-xl border border-line bg-white p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                I can donate
              </p>
              {offerStatus === "done" ? (
                <p className="mt-2 text-[13px] font-semibold text-safe">
                  Thank you. The family has been notified.
                </p>
              ) : !offerOpen ? (
                <button
                  type="button"
                  onClick={() => setOfferOpen(true)}
                  className="btn btn-blood mt-2 min-h-11 px-4 text-[13px]"
                >
                  I can donate
                </button>
              ) : (
                <form onSubmit={submitOffer} className="mt-2 space-y-2">
                  <input
                    type="text"
                    value={offerName}
                    onChange={(e) => setOfferName(e.target.value)}
                    placeholder="Your name"
                    className="w-full rounded-lg border border-line px-3 py-2 text-[13px]"
                    required
                  />
                  <label className="flex items-center gap-2 text-[12px] text-ink-soft">
                    ETA (minutes)
                    <input
                      type="number"
                      min={5}
                      max={1440}
                      value={offerEta}
                      onChange={(e) => setOfferEta(Number(e.target.value))}
                      className="w-24 rounded-lg border border-line px-2 py-1 text-[13px]"
                    />
                  </label>
                  {offerError && (
                    <p className="text-[11px] font-medium text-blood">{offerError}</p>
                  )}
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={offerStatus === "submitting"}
                      className="btn btn-blood min-h-11 px-4 text-[13px]"
                    >
                      {offerStatus === "submitting" ? "Sending..." : "Send offer"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setOfferOpen(false)}
                      className="btn btn-outline min-h-11 px-4 text-[13px]"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </section>

        {closeToken && isActive && (
          <section className="card p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">
              Manage request
            </p>
            <p className="mt-1 text-[12px] text-ink-soft">
              {request.unitsArranged ?? 0} of {request.unitsNeeded} units arranged.
            </p>
            {manageError && (
              <p className="mt-2 text-[11px] font-medium text-blood">{manageError}</p>
            )}
            {manageMessage && (
              <p className="mt-2 text-[11px] font-medium text-safe">{manageMessage}</p>
            )}
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <label className="text-[12px] text-ink-soft">
                Units needed
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={manageUnits}
                  onChange={(e) => setManageUnits(Number(e.target.value))}
                  className="ml-2 w-20 rounded-lg border border-line px-2 py-1 text-[13px]"
                />
              </label>
              <button
                type="button"
                disabled={manageBusy}
                onClick={() =>
                  manageAction({ action: "UPDATE_UNITS", unitsNeeded: manageUnits })
                }
                className="btn btn-outline min-h-11 px-3 text-[12px]"
              >
                Update units
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <label className="text-[12px] text-ink-soft">
                Units arranged
                <input
                  type="number"
                  min={0}
                  max={request.unitsNeeded}
                  value={manageArranged}
                  onChange={(e) => setManageArranged(Number(e.target.value))}
                  className="ml-2 w-20 rounded-lg border border-line px-2 py-1 text-[13px]"
                />
              </label>
              <button
                type="button"
                disabled={manageBusy}
                onClick={() =>
                  manageAction({ action: "SET_ARRANGED", unitsArranged: manageArranged })
                }
                className="btn btn-outline min-h-11 px-3 text-[12px]"
              >
                Set progress
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={manageBusy}
                onClick={() => manageAction({ action: "EXTEND", hours: 24 })}
                className="btn btn-outline min-h-11 px-3 text-[12px]"
              >
                Extend 24 hours
              </button>
              <button
                type="button"
                disabled={manageBusy}
                onClick={() => manageAction({ action: "CANCELLED" })}
                className="btn btn-outline min-h-11 px-3 text-[12px]"
              >
                Close request
              </button>
            </div>
          </section>
        )}
        <section className="card p-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">
            {t.requestStatus.outcomeTitle}
          </p>
          {request.outcome ? (
            <p className="mt-2 text-sm font-medium text-safe">
              {request.outcome === "ARRANGED"
                ? t.requestStatus.outcomeArranged
                : t.requestStatus.outcomeNotArranged}
              {request.outcomeAt ? ` · ${request.outcomeAt}` : ""}
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              {closeToken ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={manageBusy}
                    onClick={() => manageAction({ action: "MARK_ARRANGED" })}
                    className="btn btn-outline min-h-11 px-3 text-[12px]"
                  >
                    {t.requestStatus.outcomeArranged}
                  </button>
                  <button
                    type="button"
                    disabled={manageBusy}
                    onClick={() => manageAction({ action: "MARK_NOT_ARRANGED" })}
                    className="btn btn-outline min-h-11 px-3 text-[12px]"
                  >
                    {t.requestStatus.outcomeNotArranged}
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-end gap-2">
                  <label className="text-[12px] text-ink-soft">
                    {t.requestStatus.outcomeDonorPhone}
                    <input
                      type="tel"
                      value={donorPhoneInput}
                      onChange={(e) => setDonorPhoneInput(e.target.value)}
                      className="ml-2 rounded-lg border border-line px-2 py-1 text-[13px]"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={manageBusy || !donorPhoneInput.trim()}
                    onClick={async () => {
                      setManageBusy(true);
                      setManageError(null);
                      setManageMessage(null);
                      try {
                        const res = await fetch(`/api/requests/${request.shortCode}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            action: "MARK_ARRANGED",
                            donorPhone: donorPhoneInput.trim(),
                          }),
                        });
                        const data = (await res.json()) as {
                          error?: string;
                          request?: typeof request;
                        };
                        if (!res.ok || !data.request) {
                          setManageError(data.error ?? "Could not update this request.");
                          return;
                        }
                        setRequest(data.request);
                        setManageMessage(t.requestStatus.outcomeRecorded);
                      } catch {
                        setManageError("Could not update this request.");
                      } finally {
                        setManageBusy(false);
                      }
                    }}
                    className="btn btn-outline min-h-11 px-3 text-[12px]"
                  >
                    {t.requestStatus.outcomeArranged}
                  </button>
                  <button
                    type="button"
                    disabled={manageBusy || !donorPhoneInput.trim()}
                    onClick={async () => {
                      setManageBusy(true);
                      setManageError(null);
                      setManageMessage(null);
                      try {
                        const res = await fetch(`/api/requests/${request.shortCode}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            action: "MARK_NOT_ARRANGED",
                            donorPhone: donorPhoneInput.trim(),
                          }),
                        });
                        const data = (await res.json()) as {
                          error?: string;
                          request?: typeof request;
                        };
                        if (!res.ok || !data.request) {
                          setManageError(data.error ?? "Could not update this request.");
                          return;
                        }
                        setRequest(data.request);
                        setManageMessage(t.requestStatus.outcomeRecorded);
                      } catch {
                        setManageError("Could not update this request.");
                      } finally {
                        setManageBusy(false);
                      }
                    }}
                    className="btn btn-outline min-h-11 px-3 text-[12px]"
                  >
                    {t.requestStatus.outcomeNotArranged}
                  </button>
                </div>
              )}
              {manageError && (
                <p className="mt-2 text-[11px] font-medium text-blood">{manageError}</p>
              )}
              {manageMessage && (
                <p className="mt-2 text-[11px] font-medium text-safe">{manageMessage}</p>
              )}
            </div>
          )}
        </section>
        {/* Hospital district orientation map */}
        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5 sm:px-6">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 shrink-0 text-blood" aria-hidden />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                  {t.requestStatus.mapEyebrow}
                </p>
                <h2 className="text-sm font-bold text-ink">
                  {fill(t.requestStatus.mapTitle, { district: request.district })}
                </h2>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-md border border-line bg-paper px-2.5 py-1 text-[11px] font-semibold text-ink-soft">
              {t.requestStatus.mapBadge}
            </span>
          </div>

          <div className="relative aspect-[1000/572] w-full overflow-hidden bg-[#f3f7f1]">
            <CountryMapSvg
              selectedDistrict={request.district}
              marker
              zoom
              label={fill(t.requestStatus.mapAlt, {
                hospital: request.hospitalName,
                city: request.city,
                district: request.district,
              })}
            />

            <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
              <span className="inline-flex min-w-0 items-center gap-1 rounded-md border border-line bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-ink shadow-sm backdrop-blur-xs">
                <MapPin className="h-3 w-3 shrink-0 text-blood" aria-hidden />
                <span className="truncate">{request.hospitalName}</span>
              </span>
            </div>

            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-gradient-to-t from-white/95 to-transparent px-4 pb-2.5 pt-8">
              <p className="truncate text-xs font-semibold text-ink">
                {formatPlace(request.city, request.district)}
              </p>
              <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-ink-soft">
                {request.district}
              </span>
            </div>
          </div>

          <p className="border-t border-line bg-paper px-5 py-3 text-[12px] leading-relaxed text-ink-soft sm:px-6">
            {t.requestStatus.mapDisclaimer}{" "}
            <a
              href="https://github.com/opentechcommunity/map-of-nepal"
              target="_blank"
              rel="noreferrer"
              className="font-semibold underline decoration-line-strong underline-offset-2 hover:text-ink"
            >
              {t.board.mapCredit}
            </a>
          </p>
        </section>
        </div>

        {/* Side actions */}
        <aside className="space-y-4">
          <div className="card p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">
              Share this request
            </p>
            <a
              href={waShareLink(shareText)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-safe mt-3 min-h-11 w-full text-[13px]"
            >
              <Share2 className="h-4 w-4" /> Share on WhatsApp
            </a>
            <button
              type="button"
              onClick={copyLink}
              className="btn btn-outline mt-2 min-h-11 w-full text-[13px]"
            >
              {copied ? (
                <Check className="h-4 w-4 text-safe" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              {copied ? "Link copied" : "Copy live link"}
            </button>
            <p className="mt-2 break-all rounded-lg bg-paper px-2.5 py-2 font-mono text-[11px] text-ink-soft">
              {shareUrl}
            </p>
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline mt-2 min-h-11 w-full text-[13px]"
              >
                <MessageCircle className="h-4 w-4 text-safe" /> Open WhatsApp
              </a>
            )}
            <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
              The WhatsApp preview shows the blood group, hospital and live status
              automatically.
            </p>
          </div>

          {isActive ? (
            <div className="card border-blood/20 p-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-blood">
                Are you the family?
              </p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">
                Close the request the moment blood is arranged. This stops donor
                calls and hides the phone number.
              </p>

              <AnimatePresence mode="wait" initial={false}>
                {!verifyOpen ? (
                  <motion.button
                    key="mark"
                    type="button"
                    onClick={() => setVerifyOpen(true)}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: EASE }}
                    className="btn btn-ink mt-3 min-h-11 w-full text-[13px]"
                  >
                    <CheckCircle2 className="h-4 w-4" /> Mark as fulfilled
                  </motion.button>
                ) : closeToken ? (
                <motion.form
                  key="verify"
                  onSubmit={markFulfilled}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25, ease: EASE }}
                  className="mt-3"
                >
                  <p className="text-[11px] leading-relaxed text-ink-soft">
                    {t.requestStatus.closeUsesToken}
                  </p>
                  <AnimatePresence>
                    {markError && (
                      <motion.p
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="mt-1.5 flex items-start gap-1 text-[11px] font-medium text-blood"
                      >
                        <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0" />
                        {markError}
                      </motion.p>
                    )}
                  </AnimatePresence>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="submit"
                      disabled={marking}
                      className="btn btn-safe min-h-11 flex-1 text-[13px] disabled:opacity-50"
                    >
                      {marking ? (
                        <RefreshCw className="h-4 w-4 animate-spin" />
                      ) : (
                        <Check className="h-4 w-4" />
                      )}
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setVerifyOpen(false);
                        setMarkError(null);
                      }}
                      className="btn btn-outline min-h-11 px-3 text-[13px]"
                    >
                      Cancel
                    </button>
                  </div>
                </motion.form>
                ) : (
                  <p className="mt-3 text-[11px] leading-relaxed text-ink-soft">
                    {t.requestStatus.closeNeedsPrivateLink}
                  </p>
                )}
              </AnimatePresence>
              <p className="mt-2 text-[10px] leading-relaxed text-ink-soft">
                {t.requestStatus.closeWhatsappHint}
              </p>
            </div>
          ) : (
            <div className="card p-5 text-center">
              <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-safe-soft text-safe">
                <CheckCircle2 className="h-5 w-5" />
              </span>
              <p className="mt-2.5 text-[13px] font-bold text-ink">
                {fulfilled ? "Saved lives today" : expired ? "Window closed" : "Request cancelled"}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
                {fulfilled
                  ? "Thank you for keeping the network honest — closing a request is as important as posting one."
                  : "Post a fresh request if blood is still needed."}
              </p>
              <Link href="/request" className="btn btn-outline mt-3 min-h-11 w-full text-[12px]">
                Post a new request
              </Link>
            </div>
          )}

          {isActive && <AbuseReport shortCode={request.shortCode} />}
        </aside>
      </div>

      <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-[11px] text-ink-soft">
        <span className={cn("live-dot", isActive ? "text-safe" : "text-ink-soft")} />
        {isActive
          ? t.requestStatus.updatesAutomatically
          : t.requestStatus.closedReadOnly}
      </p>
    </main>
  );
}
