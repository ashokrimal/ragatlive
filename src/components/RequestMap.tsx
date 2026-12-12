"use client";

import Link from "next/link";
import { useMemo } from "react";
import { MapPin } from "lucide-react";
import type { PublicRequest } from "@/shared/types";
import { fill } from "@/shared/i18n";
import {
  nepalOutlinePoints,
  requestMapMarkers,
  type RequestMapMarker,
} from "@/shared/request-map";
import { useLang } from "./LanguageProvider";

const URGENCY_COLOR: Record<RequestMapMarker["urgency"], string> = {
  CRITICAL: "#b42318",
  URGENT: "#9a5504",
  NORMAL: "#475467",
};

export function RequestMap({ requests }: { requests: PublicRequest[] }) {
  const { t } = useLang();
  const markers = useMemo(() => requestMapMarkers(requests), [requests]);
  const outline = useMemo(() => nepalOutlinePoints(), []);

  return (
    <section
      className="mt-4 rounded-xl border border-line bg-white p-3 sm:p-4"
      aria-labelledby="request-map-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3
            id="request-map-title"
            className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-blood"
          >
            <MapPin className="h-3.5 w-3.5" aria-hidden />
            {t.board.mapTitle}
          </h3>
          <p className="mt-1 text-sm text-ink-soft">{t.board.mapHint}</p>
        </div>
        <p className="text-xs tabular text-ink-soft">
          {markers.length === 1
            ? t.board.mapPinsOne
            : fill(t.board.mapPins, { n: markers.length })}
        </p>
      </div>

      <div className="relative mt-3 aspect-[16/9] overflow-hidden rounded-lg border border-line bg-[#f3f7f1]">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="nepal-map-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e7efe2" />
              <stop offset="100%" stopColor="#f8faf6" />
            </linearGradient>
          </defs>
          <polygon
            points={outline}
            fill="url(#nepal-map-fill)"
            stroke="#9aae94"
            strokeWidth="0.7"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {markers.map((marker) => {
          const label = fill(t.board.mapPin, {
            group: marker.bloodGroup,
            hospital: marker.hospitalName,
            district: marker.district,
          });
          return (
            <Link
              key={marker.shortCode}
              href={`/r/${marker.shortCode}`}
              title={label}
              aria-label={label}
              className="absolute z-10 inline-flex h-8 min-w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white px-1 text-[10px] font-bold text-white shadow-md transition-transform hover:z-20 hover:scale-110 focus-visible:z-20 focus-visible:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              style={{
                left: `${marker.left}%`,
                top: `${marker.top}%`,
                backgroundColor: URGENCY_COLOR[marker.urgency],
              }}
            >
              {marker.bloodGroup}
            </Link>
          );
        })}

        {markers.length === 0 && (
          <p className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-ink-soft">
            {t.board.mapEmpty}
          </p>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-ink-soft">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#b42318]" aria-hidden />
          {t.board.mapCritical}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#9a5504]" aria-hidden />
          {t.board.mapUrgent}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#475467]" aria-hidden />
          {t.board.mapNormal}
        </span>
      </div>
    </section>
  );
}
