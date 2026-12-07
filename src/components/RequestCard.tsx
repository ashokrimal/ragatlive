"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpRight,
  Check,
  Droplet,
  MapPin,
  MessageCircle,
  Phone,
  Share2,
} from "lucide-react";
import { BloodBadge } from "./BloodBadge";
import { StatusPill, UrgencyPill } from "./StatusPill";
import type { PublicRequest } from "@/lib/types";
import { cn, waShareLink } from "@/lib/utils";
import { fill, relativeTime } from "@/lib/i18n";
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
  const isActive = request.status === "ACTIVE";
  const path = `/r/${request.shortCode}`;
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const { lang, t } = useLang();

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
  const shareText = isActive
    ? fill(t.card.shareActive, {
        urgency: urgencyLabel,
        group: request.bloodGroup,
        hospital: request.hospitalName,
        city: request.city,
        district: request.district,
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
        !isActive && "bg-white/70",
        !isActive && "border-slate-200",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <BloodBadge
            group={request.bloodGroup}
            muted={!isActive}
            size={compact ? "sm" : "md"}
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <UrgencyPill urgency={request.urgency} />
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                {request.source === "WHATSAPP" ? (
                  <MessageCircle className="h-3 w-3 text-safe" />
                ) : (
                  <Droplet className="h-3 w-3 text-slate-400" />
                )}
                {request.source === "WHATSAPP" ? t.card.whatsapp : t.card.web}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              {relativeTime(lang, request.createdAt, now, t)}
              <span className="mx-1.5 text-slate-300">·</span>
              <span className="font-mono text-[11px] text-slate-400">
                {request.shortCode}
              </span>
            </p>
          </div>
        </div>
        <StatusPill status={request.status} />
      </div>

      <h3 className="mt-4 text-[1.02rem] font-bold leading-snug text-ink">
        {request.hospitalName}
      </h3>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        {request.city}, {request.district}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <Droplet className="h-3.5 w-3.5 text-blood" />
          {fill(
            request.unitsNeeded > 1 ? t.card.unitsNeededPlural : t.card.unitsNeeded,
            { n: request.unitsNeeded },
          )}
        </span>
        {request.patientName && isActive && (
          <span className="text-slate-500">
            {fill(t.card.patient, { name: request.patientName })}
          </span>
        )}
      </div>

      {request.notes && (
        <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-slate-500">
          {request.notes}
        </p>
      )}

      <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3.5">
        {isActive ? (
          <>
            <a
              href={`tel:${request.contactPhone ?? ""}`}
              className="btn btn-blood flex-1 min-h-10 px-3 text-[13px]"
            >
              <Phone className="h-3.5 w-3.5" />
              {t.card.callFamily}
            </a>
            <a
              href={waShareLink(shareText)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline min-h-10 px-3 text-[13px]"
              title={t.card.shareTitle}
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.card.share}</span>
            </a>
            <button
              type="button"
              onClick={copyLink}
              className="btn btn-ghost min-h-10 px-2.5"
              title={copied ? t.card.copied : t.card.copyLink}
              aria-label={t.card.copyLink}
            >
              {copied ? (
                <Check className="h-4 w-4 text-safe" />
              ) : (
                <ArrowUpRight className="h-4 w-4" />
              )}
            </button>
          </>
        ) : (
          <>
            <Link
              href={path}
              className="btn btn-outline flex-1 min-h-10 px-3 text-[13px]"
            >
              {t.card.viewStatus}
            </Link>
            <span className="hidden text-[11px] text-slate-400 sm:block">
              {t.card.contactHidden}
            </span>
          </>
        )}
      </div>
    </article>
  );
}
