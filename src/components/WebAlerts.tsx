"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BellRing, Loader2, MapPin } from "lucide-react";

import type { DonorWebAlert } from "@/shared/types";

function postedLabel(iso: string): string {
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 60_000),
  );
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  return `${Math.floor(hours / 24)} day ago`;
}

type State = "loading" | "ready" | "claim" | "error";

/**
 * The donor's live web alert inbox. Access comes from the signed device cookie
 * set by /api/donors/claim, so this component never asks for a phone number.
 */
export function WebAlerts() {
  const [state, setState] = useState<State>("loading");
  const [alerts, setAlerts] = useState<DonorWebAlert[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch("/api/donors/alerts", { cache: "no-store" });
        if (res.status === 401) {
          if (!cancelled) setState("claim");
          return;
        }
        if (!res.ok) {
          if (!cancelled) setState("error");
          return;
        }
        const data = (await res.json()) as { alerts?: DonorWebAlert[] };
        if (!cancelled) {
          setAlerts(Array.isArray(data.alerts) ? data.alerts : []);
          setState("ready");
        }
      } catch {
        if (!cancelled) setState("error");
      }
    }

    function onClaimed() {
      setState("loading");
      void load();
    }
    function onForgotten() {
      setAlerts([]);
      setState("claim");
    }

    void load();
    window.addEventListener("ragat:donor-claimed", onClaimed);
    window.addEventListener("ragat:donor-forgotten", onForgotten);
    return () => {
      cancelled = true;
      window.removeEventListener("ragat:donor-claimed", onClaimed);
      window.removeEventListener("ragat:donor-forgotten", onForgotten);
    };
  }, []);

  return (
    <section className="card p-5 sm:p-6" aria-labelledby="web-alerts-title">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blood-soft text-blood">
          <BellRing className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 id="web-alerts-title" className="text-lg font-bold text-ink">
            Web alerts
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
            Active requests for your blood group and district. This page never
            shows the requester&apos;s phone number.
          </p>
        </div>
      </div>

      {state === "loading" && (
        <p className="mt-4 flex items-center gap-2 text-[13px] text-ink-soft">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading your alerts…
        </p>
      )}

      {state === "claim" && (
        <p className="mt-4 text-[13px] leading-relaxed text-ink-soft">
          Claim this device first. The phone code links this browser to your
          donor profile.
          <a
            href="#device-claim-title"
            className="ml-1 font-bold text-blood underline underline-offset-4"
          >
            Claim this device
          </a>
        </p>
      )}

      {state === "error" && (
        <p role="alert" className="mt-4 text-[13px] text-blood">
          Could not load your web alerts. Reload the page to try again.
        </p>
      )}

      {state === "ready" && alerts.length === 0 && (
        <p className="mt-4 text-[13px] leading-relaxed text-ink-soft">
          No matching alerts right now. Keep your profile available and check
          back after a new request is posted.
        </p>
      )}

      {state === "ready" && alerts.length > 0 && (
        <ul className="mt-4 space-y-2">
          {alerts.map((alert) => (
            <li key={alert.shortCode}>
              <Link
                href={`/r/${alert.shortCode}`}
                className="group flex min-h-16 items-center gap-3 rounded-xl border border-line bg-white px-3 py-2.5 transition hover:border-blood/40 hover:bg-blood-soft/30"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-blood-soft text-[13px] font-extrabold text-blood">
                  {alert.bloodGroup}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-[13px] font-bold text-ink">
                      {alert.unitsNeeded} unit
                      {alert.unitsNeeded === 1 ? "" : "s"} ·{" "}
                      {alert.hospitalName}
                    </span>
                    {alert.urgency === "CRITICAL" && (
                      <span className="rounded bg-blood px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-white">
                        Critical
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-soft">
                    <MapPin className="h-3 w-3 shrink-0" />
                    {alert.city}, {alert.district} ·{" "}
                    {postedLabel(alert.createdAt)}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-ink-soft transition group-hover:text-blood" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
