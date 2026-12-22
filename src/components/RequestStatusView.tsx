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
  initialNow,
  justCreated = false,
  whatsappHref,
  contactPhoneFull,
}: {
  initialRequest: PublicRequest;
  initialNow: number;
  justCreated?: boolean;
  whatsappHref?: string | null;
  contactPhoneFull?: string | null;
}) {
  const [request, setRequest] = useState(initialRequest);
  const [now, setNow] = useState(initialNow);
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
  const [feedbackDonorPhone, setFeedbackDonorPhone] = useState("");
  const [feedbackDonors, setFeedbackDonors] = useState<Array<{ phone: string; name: string }>>([]);
  const [feedbackDonorsLoaded, setFeedbackDonorsLoaded] = useState(false);
  const [feedbackHelpful, setFeedbackHelpful] = useState(true);
  const [feedbackStatus, setFeedbackStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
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
  const [bankStock, setBankStock] = useState<
    Array<{
      bankId: string;
      bankName: string;
      bloodGroup: string;
      unitsAvailable: number;
      phone: string;
      updatedAt: string;
    }>
  >([]);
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
        setOfferError(data.error ?? t.requestStatus.errOffer);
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
      setOfferError(t.requestStatus.errOffer);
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
        setManageError(data.error ?? t.requestStatus.errUpdate);
        return;
      }
      setRequest(data.request);
      setManageMessage(t.requestStatus.updated);
    } catch {
      setManageError(t.requestStatus.errUpdate);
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
    if (request.status !== "ACTIVE") return;
    let cancelled = false;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/requests/${request.shortCode}/bank-stock`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as { stock?: typeof bankStock };
        if (!cancelled) setBankStock(data.stock ?? []);
      } catch {
        /* ignore */
      }
    }, 15000);
    void (async () => {
      try {
        const res = await fetch(`/api/requests/${request.shortCode}/bank-stock`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as { stock?: typeof bankStock };
        if (!cancelled) setBankStock(data.stock ?? []);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [request.status, request.shortCode]);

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
      setMarkError(t.requestStatus.errCopy);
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
        setMarkError(data.error ?? t.requestStatus.errUpdateRequest);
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
      setMarkError(t.requestStatus.errNetwork);
    } finally {
      setMarking(false);
    }
  }

  useEffect(() => {
    if (request.status !== "FULFILLED" || !closeToken) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/requests/${request.shortCode}/feedback?closeToken=${encodeURIComponent(closeToken)}`,
          { cache: "no-store" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          donors?: Array<{ phone: string; name: string }>;
        };
        if (cancelled) return;
        const donors = data.donors ?? [];
        setFeedbackDonors(donors);
        setFeedbackDonorsLoaded(true);
        if (donors.length > 0) setFeedbackDonorPhone(donors[0].phone);
      } catch {
        /* keep manual input */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [request.status, request.shortCode, closeToken]);

  async function submitFeedback(event: React.FormEvent) {
    event.preventDefault();
    if (!closeToken || !feedbackDonorPhone.trim()) return;
    setFeedbackStatus("sending");
    try {
      const res = await fetch(`/api/requests/${request.shortCode}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          donorPhone: feedbackDonorPhone.trim(),
          helpful: feedbackHelpful,
          closeToken,
        }),
      });
      const data = (await res.json()) as { ok?: boolean };
      if (!res.ok || !data.ok) {
        setFeedbackStatus("error");
        return;
      }
      setFeedbackStatus("done");
      setFeedbackDonorPhone("");
    } catch {
      setFeedbackStatus("error");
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
        title: t.requestStatus.bannerActiveTitle,
        subtitle: `${request.urgency === "CRITICAL" ? t.requestStatus.bannerCritical : t.requestStatus.bannerOpen} · ${fill(t.card.expiresIn, { n: hoursLeft(request.expiresAt, now) })} (${formatExpiryTime(request.expiresAt, lang, now)})`,
      }
    : fulfilled
      ? {
          wrapper: "border-safe bg-gradient-to-br from-safe to-[#145435] text-white",
          icon: <CheckCircle2 className="h-4 w-4" />,
          title: t.requestStatus.bannerFulfilledTitle,
          subtitle: t.requestStatus.bannerFulfilledSubtitle,
        }
      : cancelled
        ? {
            wrapper: "border-ink bg-ink text-white",
            icon: <Lock className="h-4 w-4" />,
            title: t.requestStatus.bannerCancelledTitle,
            subtitle: t.requestStatus.bannerCancelledSubtitle,
          }
        : {
            wrapper: "border-[#43383b] bg-[#43383b] text-white",
            icon: <Clock className="h-4 w-4" />,
            title: t.requestStatus.bannerExpiredTitle,
            subtitle: t.requestStatus.bannerExpiredSubtitle,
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
                <strong className="font-bold">{t.requestStatus.liveTitle}</strong>{" "}
                {t.requestStatus.liveShare}
              </div>
              <button
                type="button"
                onClick={() => setShowNewBadge(false)}
                className="text-safe hover:text-ink"
                aria-label={t.requestStatus.dismiss}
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
                {t.requestStatus.markedFulfilled}{" "}
                <strong>{t.requestStatus.fulfilledWord}</strong>
                {t.requestStatus.markedFulfilledTail}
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
                    className="h-11 w-28 rounded-lg border border-line-strong bg-white px-2 text-[13px] focus:outline-none focus:border-blood focus:ring-3 focus:ring-blood/15"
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
      <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {banner.title}. {banner.subtitle}
      </p>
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
                {fill(t.requestStatus.requestLabel, { code: request.shortCode })}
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
                aria-label={t.requestStatus.criticalAria}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-bold shadow-sm",
                  isActive
                    ? "border-amber-200 bg-amber-300 text-ink"
                    : "border-white bg-white text-ink",
                )}
              >
                <TriangleAlert className="h-3.5 w-3.5 shrink-0 text-ink" aria-hidden />
                {t.card.urgencyUrgent}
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
                {request.hospitalConfirmedAt && (
                  <span
                    className="ml-2 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-900 align-middle"
                    title={t.card.hospitalConfirmedHint}
                    aria-label={`${t.card.hospitalConfirmed}. ${t.card.hospitalConfirmedHint}`}
                  >
                    {t.card.hospitalConfirmed}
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
                  {fill(
                    request.unitsNeeded === 1
                      ? t.requestStatus.unitOne
                      : t.requestStatus.unitMany,
                    { n: request.unitsNeeded },
                  )}
                  { (request.unitsArranged ?? 0) > 0
                    ? ` ${fill(t.requestStatus.arrangedCount, { n: request.unitsArranged ?? 0 })}`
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
                  {fill(t.requestStatus.via, {
                    source: request.source === "WHATSAPP" ? "WhatsApp" : t.requestStatus.unknownSource,
                  })}
                </span>
              </div>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 text-[13px]">
            {request.patientName && (
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-wide text-ink-soft">
                  {t.requestStatus.patient}
                </dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {request.patientName}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-wide text-ink-soft">
                {t.requestStatus.compatibleDonors}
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
                {fulfilled ? t.requestStatus.fulfilled : t.requestStatus.window}
              </dt>
              <dd className="mt-0.5 font-medium text-ink">
                {fulfilled && request.fulfilledAt
                  ? relativeTime(lang, request.fulfilledAt, now, t)
                  : isActive
                    ? `${fill(t.card.expiresIn, { n: hoursLeft(request.expiresAt, now) })} (${formatExpiryTime(request.expiresAt, lang, now)})`
                    : t.requestStatus.windowClosed}
              </dd>
            </div>
          </dl>

          {request.notes && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[13px] leading-relaxed text-amber-950">
              <span className="font-bold">{t.requestStatus.noteFromFamily}{" "}</span>
              {request.notes}
            </div>
          )}

          {request.respondedDonors > 0 && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-safe/25 bg-safe-soft px-3.5 py-3 text-[13px] text-ink">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-safe" />
              <span>
                <strong className="font-bold">
                  {fill(
                    request.respondedDonors === 1
                      ? t.requestStatus.donorOne
                      : t.requestStatus.donorMany,
                    { n: request.respondedDonors },
                  )}
                </strong>{" "}
                {fill(t.requestStatus.offeredTail, {
                  verb:
                    request.respondedDonors === 1
                      ? t.requestStatus.offeredVerbOne
                      : t.requestStatus.offeredVerbMany,
                })}
              </span>
            </div>
          )}

          {bankStock.length > 0 && (
            <div className="mt-4 rounded-xl border border-safe/25 bg-safe-soft px-3.5 py-3 text-[13px] text-ink">
              <p className="font-bold">{t.requestStatus.bankStockTitle}</p>
              <p className="mt-0.5 text-[12px] text-ink-soft">
                {t.requestStatus.bankStockLead}
              </p>
              <ul className="mt-2 space-y-1.5">
                {bankStock.map((s) => (
                  <li key={`${s.bankId}-${s.bloodGroup}`} className="text-[12px]">
                    <strong>{s.bankName}</strong> · {s.bloodGroup} ·{" "}
                    {fill(t.requestStatus.bankStockUnits, { n: s.unitsAvailable })} ·{" "}
                    {s.phone} ·{" "}
                    {fill(t.requestStatus.bankStockUpdated, {
                      at: relativeTime(lang, s.updatedAt, now, t),
                    })}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {showAlertBanner && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[13px] text-amber-950">
              <TriangleAlert className="h-4 w-4 shrink-0 text-amber-700" />
              <span>
                {!hasAlertRows
                  ? t.requestStatus.noAlerts
                  : t.requestStatus.alertsRetrying}
              </span>
            </div>
          )}

          {isActive && alerts && hasAlertRows && !showAlertBanner && (
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line bg-paper px-3.5 py-3 text-[12px] text-ink-soft">
              <span className="inline-flex items-center gap-1.5 font-bold text-ink">
                <MessageCircle className="h-4 w-4 text-safe" />
                {fill(
                  alertsDelivered === 1
                    ? t.requestStatus.donorsAlertedOne
                    : t.requestStatus.donorsAlertedMany,
                  { n: alertsDelivered },
                )}
              </span>
              {alerts.pending > 0 && (
                <span>{fill(t.requestStatus.pendingCount, { n: alerts.pending })}</span>
              )}
              {alerts.failed > 0 && (
                <span className="text-blood">
                  {fill(t.requestStatus.failedCount, { n: alerts.failed })}
                </span>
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
                        {fill(t.requestStatus.channelCounts, {
                          channel,
                          sent: counts.sent,
                          failed: counts.failed,
                          pending: counts.pending,
                        })}
                      </span>
                    );
                  })}
                </span>
              )}
              <span>{t.requestStatus.updatesLive}</span>
            </div>
          )}

          {/* Contact */}
          <div className="mt-5 rounded-xl border border-line bg-paper p-4">
            {isActive && request.contactPhone ? (
              <>
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                  {t.requestStatus.callFamily}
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
                      <Phone className="h-4 w-4" /> {t.requestStatus.call}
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
                  {t.requestStatus.shownWhileActive}
                </p>
              </>
            ) : (
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-white text-ink-soft shadow-sm">
                  <Lock className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[13px] font-bold text-ink">
                    {t.requestStatus.contactHidden}
                  </p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-ink-soft">
                    {fulfilled
                      ? t.requestStatus.contactHiddenFulfilled
                      : t.requestStatus.contactHiddenClosed}
                  </p>

                </div>
              </div>
            )}
          </div>
          {isActive && (
            <div className="mt-4 rounded-xl border border-line bg-white p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                {t.requestStatus.canDonate}
              </p>
              {offerStatus === "done" ? (
                <p className="mt-2 text-[13px] font-semibold text-safe">
                  {t.requestStatus.offerThanks}
                </p>
              ) : !offerOpen ? (
                <button
                  type="button"
                  onClick={() => setOfferOpen(true)}
                  className="btn btn-blood mt-2 min-h-11 px-4 text-[13px]"
                >
                  {t.requestStatus.canDonate}
                </button>
              ) : (
                <form onSubmit={submitOffer} className="mt-2 space-y-2">
                  <input
                    type="text"
                    value={offerName}
                    onChange={(e) => setOfferName(e.target.value)}
                    placeholder={t.requestStatus.yourName}
                    className="w-full rounded-lg border border-line px-3 py-2 text-[13px]"
                    required
                  />
                  <label className="flex items-center gap-2 text-[12px] text-ink-soft">
                    {t.requestStatus.etaMinutes}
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
                      {offerStatus === "submitting"
                        ? t.requestStatus.sending
                        : t.requestStatus.sendOffer}
                    </button>
                    <button
                      type="button"
                      onClick={() => setOfferOpen(false)}
                      className="btn btn-outline min-h-11 px-4 text-[13px]"
                    >
                      {t.requestStatus.cancel}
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
              {t.requestStatus.manageRequest}
            </p>
            <p className="mt-1 text-[12px] text-ink-soft">
              {fill(t.requestStatus.unitsArrangedLine, {
                arranged: request.unitsArranged ?? 0,
                needed: request.unitsNeeded,
              })}
            </p>
            {manageError && (
              <p className="mt-2 text-[11px] font-medium text-blood">{manageError}</p>
            )}
            {manageMessage && (
              <p className="mt-2 text-[11px] font-medium text-safe">{manageMessage}</p>
            )}
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <label className="text-[12px] text-ink-soft">
                {t.requestStatus.unitsNeeded}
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
                {t.requestStatus.updateUnits}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <label className="text-[12px] text-ink-soft">
                {t.requestStatus.unitsArranged}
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
                {t.requestStatus.setProgress}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={manageBusy}
                onClick={() => manageAction({ action: "EXTEND", hours: 24 })}
                className="btn btn-outline min-h-11 px-3 text-[12px]"
              >
                {t.requestStatus.extend24}
              </button>
              <button
                type="button"
                disabled={manageBusy}
                onClick={() => manageAction({ action: "CANCELLED" })}
                className="btn btn-outline min-h-11 px-3 text-[12px]"
              >
                {t.requestStatus.closeRequest}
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
                          setManageError(data.error ?? t.requestStatus.errUpdate);
                          return;
                        }
                        setRequest(data.request);
                        setManageMessage(t.requestStatus.outcomeRecorded);
                      } catch {
                        setManageError(t.requestStatus.errUpdate);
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
                          setManageError(data.error ?? t.requestStatus.errUpdate);
                          return;
                        }
                        setRequest(data.request);
                        setManageMessage(t.requestStatus.outcomeRecorded);
                      } catch {
                        setManageError(t.requestStatus.errUpdate);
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
        {fulfilled && closeToken && (
          <section className="card p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">
              {t.requestStatus.feedbackTitle}
            </p>
            <p className="mt-1 text-[12px] text-ink-soft">
              {t.requestStatus.feedbackBody}
            </p>
            {feedbackStatus === "done" ? (
              <p className="mt-3 text-[13px] font-semibold text-safe">
                {t.requestStatus.feedbackThanks}
              </p>
            ) : (
              <form onSubmit={submitFeedback} className="mt-3 space-y-3">
                {feedbackDonors.length > 0 ? (
                  <fieldset className="space-y-2">
                    <legend className="text-[12px] text-ink-soft">
                      {t.requestStatus.feedbackPickDonor}
                    </legend>
                    {feedbackDonors.map((donor) => (
                      <label
                        key={donor.phone}
                        className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-[13px] text-ink"
                      >
                        <input
                          type="radio"
                          name="feedbackDonor"
                          value={donor.phone}
                          checked={feedbackDonorPhone === donor.phone}
                          onChange={() => setFeedbackDonorPhone(donor.phone)}
                          required
                          className="h-4 w-4"
                        />
                        <span className="font-semibold">{donor.name}</span>
                        <span className="text-ink-soft">{donor.phone}</span>
                      </label>
                    ))}
                  </fieldset>
                ) : (
                  <label className="block text-[12px] text-ink-soft">
                    {feedbackDonorsLoaded &&
                      t.requestStatus.feedbackNoDonors}{" "}
                    {t.requestStatus.feedbackDonorPhone}
                    <input
                      type="tel"
                      value={feedbackDonorPhone}
                      onChange={(e) => setFeedbackDonorPhone(e.target.value)}
                      required
                      className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-[13px]"
                    />
                  </label>
                )}
                <label className="flex items-center gap-2 text-[12px] text-ink">
                  <input
                    type="checkbox"
                    checked={feedbackHelpful}
                    onChange={(e) => setFeedbackHelpful(e.target.checked)}
                    className="h-4 w-4"
                  />
                  {t.requestStatus.feedbackHelpful}
                </label>
                {feedbackStatus === "error" && (
                  <p className="text-[11px] font-medium text-blood">
                    {t.requestStatus.feedbackError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={feedbackStatus === "sending"}
                  className="btn btn-blood min-h-11 px-4 text-[13px] disabled:opacity-60"
                >
                  {feedbackStatus === "sending"
                    ? t.requestStatus.sending
                    : t.requestStatus.feedbackSubmit}
                </button>
              </form>
            )}
          </section>
        )}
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
              {t.requestStatus.shareRequest}
            </p>
            <a
              href={waShareLink(shareText)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-safe mt-3 min-h-11 w-full text-[13px]"
            >
              <Share2 className="h-4 w-4" /> {t.requestStatus.shareWhatsapp}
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
              {copied ? t.requestStatus.copied : t.requestStatus.copyLink}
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
                <MessageCircle className="h-4 w-4 text-safe" /> {t.requestStatus.openWhatsapp}
              </a>
            )}
            <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
              {t.requestStatus.whatsappPreviewNote}
            </p>
          </div>

          {isActive ? (
            <div className="card border-blood/20 p-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-blood">
                {t.requestStatus.familyTitle}
              </p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">
                {t.requestStatus.familyBody}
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
                    <CheckCircle2 className="h-4 w-4" /> {t.requestStatus.markFulfilled}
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
                      {t.requestStatus.confirm}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setVerifyOpen(false);
                        setMarkError(null);
                      }}
                      className="btn btn-outline min-h-11 px-3 text-[13px]"
                    >
                      {t.requestStatus.cancel}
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
                {fulfilled
                  ? t.requestStatus.savedLives
                  : expired
                    ? t.requestStatus.windowClosedTitle
                    : t.requestStatus.bannerCancelledTitle}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
                {fulfilled ? t.requestStatus.thankYou : t.requestStatus.postFresh}
              </p>
              <Link href="/request" className="btn btn-outline mt-3 min-h-11 w-full text-[12px]">
                {t.requestStatus.postNew}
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
