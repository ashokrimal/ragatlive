"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Droplet,
  MapPin,
  Phone,
  Share2,
} from "lucide-react";
import { BloodBadge } from "./BloodBadge";
import { StatusPill, UrgencyPill } from "./StatusPill";
import type { PublicRequest } from "@/shared/types";
import { requestTrust } from "@/shared/trust";
import { cn, formatExpiryTime, hoursLeft, waShareLink } from "@/shared/utils";
import { formatPlace } from "@/shared/place";
import { bloodComponentLabel, fill, relativeTime } from "@/shared/i18n";
import { useLang } from "./LanguageProvider";

export function RequestCard({
  request,
  now,
  compact = false,
}: {
  request: PublicRequest;
  now: number;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  const isActive = request.status === "ACTIVE";
  const trust = requestTrust(request);
  const path = `/r/${request.shortCode}`;
  const { lang, t } = useLang();

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const urgencyLabel =
    request.urgency === "CRITICAL"
      ? t.card.urgencyCritical
      : request.urgency === "URGENT"
        ? t.card.urgencyUrgent
        : t.card.urgencyNormal;
  const statusLabel =
    request.status === "ACTIVE"
      ? t.card.statusActive
      : request.status === "FULFILLED"
        ? t.card.statusFulfilled
        : request.status === "EXPIRED"
          ? t.card.statusExpired
          : t.card.statusCancelled;
  const unitsText = `${request.unitsNeeded} ${
    request.unitsNeeded > 1 ? t.common.units : t.common.unit
  }`;

  // The message a family forwards to a WhatsApp group — the main way a request
  // travels, so it is written in the reader's language, not the site's.
  const place = formatPlace(request.city, request.district);
  const hasComponent =
    request.component !== undefined && request.component !== "WHOLE_BLOOD";
  const shareText = isActive
    ? hasComponent
      ? fill(t.card.shareActiveComponent, {
          urgency: urgencyLabel,
          group: request.bloodGroup,
          component: bloodComponentLabel(t, request.component),
          hospital: request.hospitalName,
          place,
          units: unitsText,
          url: `${origin}${path}`,
        })
      : fill(t.card.shareActive, {
          urgency: urgencyLabel,
          group: request.bloodGroup,
          hospital: request.hospitalName,
          place,
          units: unitsText,
          url: `${origin}${path}`,
        })
    : fill(t.card.shareClosed, {
        code: request.shortCode,
        city: request.city,
        group: request.bloodGroup,
        status: statusLabel,
      });

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${origin}${path}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <article
      className={cn(
        "card card-hover flex flex-col p-5",
        !isActive && "bg-paper/60",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3.5 min-w-0">
          <BloodBadge
            group={request.bloodGroup}
            muted={!isActive}
            size={compact ? "sm" : "md"}
          />
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold leading-snug text-ink">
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
            </h3>
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-ink-soft">
              <UrgencyPill urgency={request.urgency} />
              <span aria-hidden="true">·</span>
              <span>{relativeTime(lang, request.createdAt, now, t)}</span>
              {isActive && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {fill(t.card.expiresIn, {
                      n: hoursLeft(request.expiresAt, now),
                    })}{" "}
                    ({formatExpiryTime(request.expiresAt, lang, now)})
                  </span>
                </>
              )}
            </p>
          </div>
        </div>
        <StatusPill status={request.status} />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-ink-soft">
        <span className="inline-flex items-center gap-1.5 font-medium text-ink">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-ink-soft" aria-hidden />
          {place}
        </span>
        <span aria-hidden="true" className="text-line">
          /
        </span>
        <span className="inline-flex items-center gap-1.5 tabular font-medium text-ink">
          <Droplet className="h-3.5 w-3.5 text-blood" aria-hidden />
          {fill(
            request.unitsNeeded > 1 ? t.card.unitsNeededPlural : t.card.unitsNeeded,
            { n: request.unitsNeeded },
          )}
        </span>
        {hasComponent && (
          <>
            <span aria-hidden="true" className="text-line">
              /
            </span>
            <span className="font-medium text-ink">
              {bloodComponentLabel(t, request.component)}
            </span>
          </>
        )}
        {request.patientName && isActive && (
          <>
            <span aria-hidden="true" className="text-line">
              /
            </span>
            <span>{fill(t.card.patient, { name: request.patientName })}</span>
          </>
        )}
      </div>

      {request.notes && (
        <p className="mt-2.5 line-clamp-2 text-[13px] leading-relaxed text-ink-soft">
          {request.notes}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line/70 pt-3.5">
        {isActive ? (
          <>
            <a
              href={`tel:${request.contactPhone ?? ""}`}
              className="btn btn-blood min-h-11 flex-1 whitespace-nowrap px-3 text-[13px]"
            >
              <Phone className="h-3.5 w-3.5" aria-hidden />
              {t.card.callFamily}
            </a>
            <Link
              href={path}
              className="btn btn-outline min-h-11 whitespace-nowrap px-3 text-[13px]"
            >
              {t.card.canDonate}
            </Link>
            <a
              href={waShareLink(shareText)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline min-h-11 whitespace-nowrap px-3 text-[13px]"
              title={t.card.shareTitle}
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden />
              <span>{t.card.share}</span>
            </a>
            <button
              type="button"
              onClick={copyLink}
              className="btn btn-ghost min-h-11 px-2.5"
              title={copied ? t.card.copied : t.card.copyLink}
              aria-label={t.card.copyLink}
            >
              {copied ? (
                <Check className="h-4 w-4 text-safe" aria-hidden />
              ) : (
                <ArrowUpRight className="h-4 w-4" aria-hidden />
              )}
              <span className="sr-only">
                {copied ? t.card.copied : t.card.copyLink}
              </span>
            </button>
          </>
        ) : (
          <>
            <Link
              href={path}
              className="btn btn-outline min-h-11 flex-1 px-3 text-[13px]"
            >
              {t.card.viewStatus}
            </Link>
            <span className="hidden text-xs text-ink-soft sm:block">
              {t.card.contactHidden}
            </span>
          </>
        )}
      </div>
    </article>
  );
}
