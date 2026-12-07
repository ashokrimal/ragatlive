"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock,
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
import { compatibleDonorGroups } from "@/lib/blood-logic";
import type { PublicRequest } from "@/lib/types";
import {
  cn,
  hoursLeft,
  timeAgo,
  waChatLink,
  waShareLink,
} from "@/lib/utils";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AbuseReport } from "./AbuseReport";
import { BloodBadge } from "./BloodBadge";
import { EASE } from "./Motion";
import { StatusPill, UrgencyPill } from "./StatusPill";

function prettyPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.length !== 13) return phone;
  const local = digits.slice(3);
  return `+977 ${local.slice(0, 3)}-${local.slice(3, 6)}-${local.slice(6)}`;
}

export function RequestStatusView({
  initialRequest,
  justCreated = false,
}: {
  initialRequest: PublicRequest;
  justCreated?: boolean;
}) {
  const [request, setRequest] = useState(initialRequest);
  const [now, setNow] = useState(Date.now());
  const [copied, setCopied] = useState(false);
  const [showNewBadge, setShowNewBadge] = useState(justCreated);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [digits, setDigits] = useState("");
  const [markError, setMarkError] = useState<string | null>(null);
  const [marking, setMarking] = useState(false);
  const [justFulfilled, setJustFulfilled] = useState(false);
  const [secondsAgo, setSecondsAgo] = useState(0);

  const origin =
    typeof window === "undefined" ? "" : window.location.origin;
  const shareUrl = `${origin}/r/${request.shortCode}`;
  const isActive = request.status === "ACTIVE";
  const reduce = useReducedMotion();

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
        const data = (await res.json()) as { request: PublicRequest };
        if (cancelled) return;
        setRequest(data.request);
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
            };
            setRequest(data.request);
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

  const shareText = isActive
    ? `🚨 ${request.urgency} — ${request.bloodGroup} blood needed in ${request.city}\n` +
      `${request.unitsNeeded} unit${request.unitsNeeded > 1 ? "s" : ""} at ${request.hospitalName}, ${request.city} (${request.district})\n` +
      `Live status & contact: ${shareUrl}\nPlease forward this to your groups.`
    : `✅ ${request.shortCode} — the ${request.bloodGroup} blood request at ${request.hospitalName}, ${request.city} is ${request.status.toLowerCase()}.\n${shareUrl}`;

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
        body: JSON.stringify({ action: "FULFILLED", verifyLast4: digits }),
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
      setDigits("");
    } catch {
      setMarkError("Network error — try again.");
    } finally {
      setMarking(false);
    }
  }

  const expired = request.status === "EXPIRED";
  const fulfilled = request.status === "FULFILLED";
  const cancelled = request.status === "CANCELLED";

  const banner = isActive
    ? {
        wrapper: "border-red-200 bg-gradient-to-br from-blood to-blood-dark text-white",
        icon: <span className="live-dot text-white" />,
        title: "Blood still needed",
        subtitle: `${request.urgency === "CRITICAL" ? "Critical case" : "Open request"} · expires in about ${hoursLeft(request.expiresAt, now)}h`,
      }
    : fulfilled
      ? {
          wrapper: "border-green-200 bg-gradient-to-br from-[#16a34a] to-[#15803d] text-white",
          icon: <CheckCircle2 className="h-4 w-4" />,
          title: "Request fulfilled",
          subtitle: "Contact number hidden · donor alerts stopped",
        }
      : cancelled
        ? {
            wrapper: "border-slate-300 bg-slate-700 text-white",
            icon: <Lock className="h-4 w-4" />,
            title: "Request cancelled",
            subtitle: "This request is no longer open",
          }
        : {
            wrapper: "border-slate-300 bg-slate-600 text-white",
            icon: <Clock className="h-4 w-4" />,
            title: "Request expired",
            subtitle: "This request passed its 24-hour window",
          };

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 pb-20 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 transition hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" /> Live board
        </Link>
        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          <span
            className={cn(
              "live-dot",
              isActive ? "text-safe" : "text-slate-400",
            )}
          />
          {isActive ? "Live" : "Closed"} · checked {secondsAgo}s ago
          <span className="hidden font-mono text-slate-400 sm:inline">
            /r/{request.shortCode}
          </span>
        </div>
      </div>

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
            <div className="mt-4 flex items-start gap-3 rounded-xl border border-green-200 bg-safe-soft p-3.5 text-[13px] text-green-900">
              <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-safe" />
              <div className="flex-1">
                <strong className="font-bold">Your request is live.</strong> Share
                the link below in your WhatsApp groups — it updates
                automatically.
              </div>
              <button
                type="button"
                onClick={() => setShowNewBadge(false)}
                className="text-green-700 hover:text-green-900"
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
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-green-200 bg-safe-soft p-3.5 text-[13px] text-green-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-safe" />
              <p>
                Marked fulfilled. The board and every shared link now show{" "}
                <strong>FULFILLED</strong>, and the contact number is hidden.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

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
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/70">
                Request {request.shortCode}
              </p>
              <h1 className="mt-0.5 text-xl font-extrabold leading-tight sm:text-2xl">
                {banner.title}
              </h1>
              <p className="mt-1 text-[13px] text-white/80">{banner.subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <UrgencyPill
              urgency={request.urgency}
              className={isActive ? "bg-white/20 text-white" : "bg-white/20 text-white"}
            />
            <StatusPill
              status={request.status}
              className="border-white/30 bg-white/15 text-white"
            />
          </div>
        </div>

        {isActive && (
          <div className="mt-4">
            <div className="h-1.5 overflow-hidden rounded-full bg-white/20">
              <motion.div
                initial={{ width: 0 }}
                animate={{
                  width: `${Math.min(
                    100,
                    Math.max(3, (hoursLeft(request.expiresAt, now) / 24) * 100),
                  )}%`,
                }}
                transition={{ duration: 0.9, ease: EASE }}
                className="h-full rounded-full bg-white/80"
              />
            </div>
            <p className="mt-1.5 text-[10px] font-medium uppercase tracking-[0.1em] text-white/60">
              Time left in the 24-hour window
            </p>
          </div>
        )}
        </motion.section>
      </AnimatePresence>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_300px]">
        {/* Main detail */}
        <section className="card p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <div className="flex flex-col items-center gap-1.5">
              <BloodBadge
                group={request.bloodGroup}
                size="lg"
                muted={!isActive}
              />
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                needed
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-extrabold leading-snug text-ink sm:text-xl">
                {request.hospitalName}
              </h2>
              <p className="mt-1 flex items-center gap-1.5 text-[13px] text-slate-600">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                {request.city}, {request.district}
              </p>
              <div className="mt-3 flex flex-wrap gap-2 text-[12px]">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-paper px-2.5 py-1 font-semibold text-slate-700">
                  <Droplet className="h-3.5 w-3.5 text-blood" />
                  {request.unitsNeeded} unit{request.unitsNeeded > 1 ? "s" : ""}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-paper px-2.5 py-1 text-slate-600">
                  <Clock className="h-3.5 w-3.5" />
                  {timeAgo(request.createdAt, now)}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-paper px-2.5 py-1 text-slate-600">
                  via {request.source === "WHATSAPP" ? "WhatsApp" : "Web"}
                </span>
              </div>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-slate-100 pt-4 text-[13px]">
            {request.patientName && (
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  Patient
                </dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {request.patientName}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Compatible donors
              </dt>
              <dd className="mt-1 flex flex-wrap gap-1">
                {compatibleDonorGroups(request.bloodGroup).map((group) => (
                  <span
                    key={group}
                    className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-600"
                  >
                    {group}
                  </span>
                ))}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                {fulfilled ? "Fulfilled" : "Window"}
              </dt>
              <dd className="mt-0.5 font-medium text-ink">
                {fulfilled && request.fulfilledAt
                  ? timeAgo(request.fulfilledAt, now)
                  : isActive
                    ? `${hoursLeft(request.expiresAt, now)}h remaining`
                    : "24h window closed"}
              </dd>
            </div>
          </dl>

          {request.notes && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[13px] leading-relaxed text-amber-900">
              <span className="font-bold">Note from the family: </span>
              {request.notes}
            </div>
          )}

          {request.respondedDonors > 0 && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-green-200 bg-safe-soft px-3.5 py-3 text-[13px] text-green-900">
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

          {/* Contact */}
          <div className="mt-5 rounded-xl border border-slate-200 bg-paper p-4">
            {isActive && request.contactPhone ? (
              <>
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                  Call the family
                </p>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xl font-extrabold tracking-tight text-ink">
                    {prettyPhone(request.contactPhone)}
                  </p>
                  <div className="flex gap-2">
                    <a
                      href={`tel:${request.contactPhone}`}
                      className="btn btn-blood min-h-11 px-4 text-[13px]"
                    >
                      <Phone className="h-4 w-4" /> Call
                    </a>
                    <a
                      href={waChatLink(
                        request.contactPhone,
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
                <p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-safe" />
                  Shown only while the request is active. Hidden automatically
                  after 24h or when fulfilled.
                </p>
              </>
            ) : (
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-slate-400 shadow-sm">
                  <Lock className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[13px] font-bold text-ink">
                    Contact number hidden
                  </p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-slate-500">
                    {fulfilled
                      ? "Blood was arranged. The family's number has been removed from this page and from the public board."
                      : "This request is no longer active, so the number is no longer public."}
                  </p>

                </div>
              </div>
            )}
          </div>
        </section>

        {/* Side actions */}
        <aside className="space-y-4">
          <div className="card p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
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
            <p className="mt-2 break-all rounded-lg bg-paper px-2.5 py-2 font-mono text-[11px] text-slate-500">
              {shareUrl}
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              The WhatsApp preview shows the blood group, hospital and live status
              automatically.
            </p>
          </div>

          {isActive ? (
            <div className="card border-red-100 p-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-blood">
                Are you the family?
              </p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-slate-600">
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
                ) : (
                <motion.form
                  key="verify"
                  onSubmit={markFulfilled}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25, ease: EASE }}
                  className="mt-3"
                >
                  <label
                    htmlFor="last4"
                    className="text-[11px] font-semibold text-slate-600"
                  >
                    Confirm the last 4 digits of the contact number
                  </label>
                  <input
                    id="last4"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={4}
                    value={digits}
                    onChange={(event) => {
                      setDigits(event.target.value.replace(/\D/g, ""));
                      setMarkError(null);
                    }}
                    placeholder="••••"
                    className="field mt-1.5 h-11 text-center text-lg font-bold tracking-[0.4em]"
                  />
                  <AnimatePresence>
                    {markError && (
                      <motion.p
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="mt-1.5 flex items-start gap-1 text-[11px] font-medium text-red-600"
                      >
                        <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0" />
                        {markError}
                      </motion.p>
                    )}
                  </AnimatePresence>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="submit"
                      disabled={marking || digits.length !== 4}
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
                        setDigits("");
                        setMarkError(null);
                      }}
                      className="btn btn-outline min-h-11 px-3 text-[13px]"
                    >
                      Cancel
                    </button>
                  </div>
                </motion.form>
                )}
              </AnimatePresence>
              <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
                Posted from WhatsApp? Simply reply <strong>DONE</strong> in the
                chat instead.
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
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                {fulfilled
                  ? "Thank you for keeping the network honest — closing a request is as important as posting one."
                  : "Post a fresh request if blood is still needed."}
              </p>
              <Link href="/request" className="btn btn-outline mt-3 min-h-10 w-full text-[12px]">
                Post a new request
              </Link>
            </div>
          )}

          {isActive && <AbuseReport shortCode={request.shortCode} />}
        </aside>
      </div>

      <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-400">
        <span className={cn("live-dot", isActive ? "text-safe" : "text-slate-300")} />
        {isActive
          ? "This page updates live as the status changes."
          : "This request is closed and read-only."}
      </p>
    </main>
  );
}
