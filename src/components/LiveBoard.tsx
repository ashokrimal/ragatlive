"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Droplet,
  Plus,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { DISTRICTS, PROVINCES } from "@/data/nepal-locations";
import { BLOOD_GROUPS, type PublicRequest, type Urgency } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EASE } from "./Motion";
import { RequestCard } from "./RequestCard";

export interface BoardStats {
  activeRequests: number;
  criticalRequests: number;
  donors: number;
  availableDonors: number;
  fulfilledTotal: number;
}

type Tab = "active" | "closed" | "all";

const URGENCY_ORDER: Record<Urgency, number> = {
  CRITICAL: 0,
  URGENT: 1,
  NORMAL: 2,
};

export function LiveBoard({
  initialRequests,
  initialStats,
}: {
  initialRequests: PublicRequest[];
  initialStats: BoardStats;
}) {
  const [requests, setRequests] = useState(initialRequests);
  const [stats, setStats] = useState(initialStats);
  const [district, setDistrict] = useState("all");
  const [bloodGroup, setBloodGroup] = useState("all");
  const [urgency, setUrgency] = useState("all");
  const [tab, setTab] = useState<Tab>("active");
  const [now, setNow] = useState(Date.now());
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const reduce = useReducedMotion();

  const refresh = useCallback(async () => {
    try {
      setRefreshing(true);
      const res = await fetch("/api/requests", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        requests: PublicRequest[];
        stats: BoardStats;
      };
      setRequests(data.requests);
      setStats(data.stats);
      setNow(Date.now());
      setUpdatedAt(Date.now());
    } catch {
      /* keep last known state */
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const interval = setInterval(refresh, 10_000);
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(interval);
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const districtsInUse = useMemo(
    () =>
      Array.from(new Set(requests.map((r) => r.district))).sort((a, b) =>
        a.localeCompare(b),
      ),
    [requests],
  );

  const filtered = useMemo(() => {
    const list = requests.filter((r) => {
      if (tab === "active" && r.status !== "ACTIVE") return false;
      if (tab === "closed" && r.status === "ACTIVE") return false;
      if (district !== "all" && r.district !== district) return false;
      if (bloodGroup !== "all" && r.bloodGroup !== bloodGroup) return false;
      if (urgency !== "all" && r.urgency !== urgency) return false;
      return true;
    });
    return list.sort((a, b) => {
      if (a.status !== b.status) return a.status === "ACTIVE" ? -1 : 1;
      const urgencyDiff =
        (URGENCY_ORDER[a.urgency] ?? 3) - (URGENCY_ORDER[b.urgency] ?? 3);
      if (urgencyDiff !== 0) return urgencyDiff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [requests, tab, district, bloodGroup, urgency]);

  const activeCount = requests.filter((r) => r.status === "ACTIVE").length;
  const closedCount = requests.length - activeCount;
  const hasFilters =
    district !== "all" || bloodGroup !== "all" || urgency !== "all";

  function resetFilters() {
    setDistrict("all");
    setBloodGroup("all");
    setUrgency("all");
  }

  return (
    <section id="board" className="mx-auto max-w-6xl px-4 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pt-12">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-blood">
            <span className="live-dot" />
            Live across Nepal
          </div>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Requests on the board
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            {stats.activeRequests} active · {stats.criticalRequests} critical ·{" "}
            {stats.availableDonors} donors available
            {updatedAt && (
              <span className="hidden sm:inline">
                {" "}
                · synced{" "}
                {new Date(updatedAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="btn btn-outline min-h-10 px-3 text-[13px]"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
            />
            Refresh
          </button>
          <Link href="/request" className="btn btn-blood min-h-10 px-3.5 text-[13px]">
            <Plus className="h-4 w-4" />
            Post request
          </Link>
        </div>
      </div>

      <div className="mt-6 flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
        {(
          [
            ["active", `Active (${activeCount})`],
            ["closed", `Closed (${closedCount})`],
            ["all", "All"],
          ] as const
        ).map(([value, label]) => {
          const active = tab === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              aria-pressed={active}
              className={cn(
                "relative flex-1 rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors",
                active ? "text-white" : "text-slate-600 hover:bg-slate-100",
              )}
            >
              {active && (
                <motion.span
                  layoutId="board-tab"
                  className="absolute inset-0 rounded-lg bg-ink"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                />
              )}
              <span className="relative">{label}</span>
            </button>
          );
        })}
      </div>

      <motion.div
        layout
        className="mt-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-4"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400 sm:w-28">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filter
          </div>

          <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-3">
            <label className="sr-only" htmlFor="filter-district">
              District
            </label>
            <select
              id="filter-district"
              value={district}
              onChange={(event) => setDistrict(event.target.value)}
              className="field py-2.5 text-[13px]"
            >
              <option value="all">All districts</option>
              {PROVINCES.map((province) => (
                <optgroup key={province} label={province}>
                  {DISTRICTS.filter(
                    (d) => d.province === province && districtsInUse.includes(d.name),
                  ).map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            <label className="sr-only" htmlFor="filter-group">
              Blood group
            </label>
            <select
              id="filter-group"
              value={bloodGroup}
              onChange={(event) => setBloodGroup(event.target.value)}
              className="field py-2.5 text-[13px]"
            >
              <option value="all">All blood groups</option>
              {BLOOD_GROUPS.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>

            <label className="sr-only" htmlFor="filter-urgency">
              Urgency
            </label>
            <select
              id="filter-urgency"
              value={urgency}
              onChange={(event) => setUrgency(event.target.value)}
              className="field col-span-2 py-2.5 text-[13px] sm:col-span-1"
            >
              <option value="all">Any urgency</option>
              <option value="CRITICAL">Critical</option>
              <option value="URGENT">Urgent</option>
              <option value="NORMAL">Normal</option>
            </select>
          </div>

          <AnimatePresence>
            {hasFilters && (
              <motion.button
                type="button"
                onClick={resetFilters}
                initial={{ opacity: 0, x: 6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 6 }}
                className="text-[12px] font-semibold text-blood hover:underline"
              >
                Clear
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      <div className="mt-4 flex items-center justify-between text-[12px] text-slate-500">
        <p className="flex items-center gap-1">
          Showing{" "}
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={filtered.length}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="font-semibold text-ink"
            >
              {filtered.length}
            </motion.span>
          </AnimatePresence>
          request{filtered.length === 1 ? "" : "s"}
          {hasFilters ? " with filters" : ""}
        </p>
        <p className="hidden items-center gap-1.5 sm:flex">
          <span className="live-dot text-safe" /> Auto-refresh every 10s
        </p>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {filtered.length === 0 ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-16 text-center"
          >
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-blood-soft text-blood">
              <Droplet className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-base font-bold text-ink">
              No requests match this view
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
              Try clearing the filters, or post the request you are looking for —
              it takes 30 seconds.
            </p>
            <div className="mt-5 flex justify-center gap-2">
              {hasFilters && (
                <button onClick={resetFilters} className="btn btn-outline text-[13px]">
                  Clear filters
                </button>
              )}
              <Link href="/request" className="btn btn-blood text-[13px]">
                Post a request <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="grid"
            layout
            className="mt-4 grid gap-4 sm:grid-cols-2"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {filtered.map((request) => (
                <motion.div
                  key={request.shortCode}
                  layout
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.28, ease: EASE }}
                >
                  <RequestCard request={request} now={now} />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
