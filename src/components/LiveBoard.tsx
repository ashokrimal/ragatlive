"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
import type { BoardTab } from "@/lib/request-filters";
import { BLOOD_GROUPS, type PublicRequest } from "@/lib/types";
import { cn } from "@/lib/utils";
import { fill } from "@/lib/i18n";
import { useLang } from "./LanguageProvider";
import { EASE } from "./Motion";
import { RequestCard } from "./RequestCard";

export interface BoardStats {
  activeRequests: number;
  criticalRequests: number;
  closedRequests: number;
  donors: number;
  availableDonors: number;
  fulfilledTotal: number;
}

type BoardResponse = {
  requests: PublicRequest[];
  stats: BoardStats;
  total: number;
};

const PAGE_SIZE = 60;

function boardQuery(
  tab: BoardTab,
  district: string,
  bloodGroup: string,
  urgency: string,
  offset: number,
): string {
  const params = new URLSearchParams({
    status: tab,
    limit: String(PAGE_SIZE),
    offset: String(offset),
  });
  if (district !== "all") params.set("district", district);
  if (bloodGroup !== "all") params.set("bloodGroup", bloodGroup);
  if (urgency !== "all") params.set("urgency", urgency);
  return params.toString();
}

export function LiveBoard({
  initialRequests,
  initialStats,
  initialTotal,
}: {
  initialRequests: PublicRequest[];
  initialStats: BoardStats;
  initialTotal: number;
}) {
  const [requests, setRequests] = useState(initialRequests);
  const [stats, setStats] = useState(initialStats);
  const [total, setTotal] = useState(initialTotal);
  const [district, setDistrict] = useState("all");
  const [bloodGroup, setBloodGroup] = useState("all");
  const [urgency, setUrgency] = useState("all");
  const [tab, setTab] = useState<BoardTab>("active");
  const [now, setNow] = useState(Date.now());
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const reduce = useReducedMotion();
  const { t } = useLang();

  const requestSeq = useRef(0);

  // Filters live on the server now, so every view is one paged query.
  const loadPage = useCallback(
    async (offset: number) => {
      const seq = ++requestSeq.current;
      const query = boardQuery(tab, district, bloodGroup, urgency, offset);
      const res = await fetch(`/api/requests?${query}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as BoardResponse;
      // A newer filter change or poll already won: drop this stale response.
      if (seq !== requestSeq.current) return;
      setRequests((previous) =>
        offset > 0 ? [...previous, ...data.requests] : data.requests,
      );
      setStats(data.stats);
      setTotal(data.total);
      setNow(Date.now());
      setUpdatedAt(Date.now());
    },
    [tab, district, bloodGroup, urgency],
  );

  const refresh = useCallback(async () => {
    try {
      setRefreshing(true);
      await loadPage(0);
    } catch {
      /* keep last known state */
    } finally {
      setRefreshing(false);
    }
  }, [loadPage]);

  const firstRun = useRef(true);
  useEffect(() => {
    // The first render already came with this view's first page from the server.
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 10_000);
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(interval);
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  async function loadMore() {
    try {
      setLoadingMore(true);
      await loadPage(requests.length);
    } catch {
      /* keep what is already on screen */
    } finally {
      setLoadingMore(false);
    }
  }

  const hasFilters =
    district !== "all" || bloodGroup !== "all" || urgency !== "all";
  const activeCount = stats.activeRequests;
  const closedCount = stats.closedRequests;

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
            {t.board.liveAcrossNepal}
          </div>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {t.board.title}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            {fill(t.board.stats, {
              active: stats.activeRequests,
              critical: stats.criticalRequests,
              donors: stats.availableDonors,
            })}
            {updatedAt && (
              <span className="hidden sm:inline">
                {" "}
                ·{" "}
                {fill(t.board.synced, {
                  time: new Date(updatedAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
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
            {t.board.refresh}
          </button>
          <Link href="/request" className="btn btn-blood min-h-10 px-3.5 text-[13px]">
            <Plus className="h-4 w-4" />
            {t.board.postRequest}
          </Link>
        </div>
      </div>

      <div className="mt-6 flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
        {(
          [
            ["active", fill(t.board.tabActive, { n: activeCount })],
            ["closed", fill(t.board.tabClosed, { n: closedCount })],
            ["all", fill(t.board.tabAll, { n: activeCount + closedCount })],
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
            {t.board.filter}
          </div>

          <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-3">
            <label className="sr-only" htmlFor="filter-district">
              {t.requestForm.district}
            </label>
            <select
              id="filter-district"
              value={district}
              onChange={(event) => setDistrict(event.target.value)}
              className="field py-2.5 text-[13px]"
            >
              <option value="all">{t.board.allDistricts}</option>
              {PROVINCES.map((province) => (
                <optgroup key={province} label={province}>
                  {DISTRICTS.filter((d) => d.province === province).map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            <label className="sr-only" htmlFor="filter-group">
              {t.requestForm.bloodGroup}
            </label>
            <select
              id="filter-group"
              value={bloodGroup}
              onChange={(event) => setBloodGroup(event.target.value)}
              className="field py-2.5 text-[13px]"
            >
              <option value="all">{t.board.allGroups}</option>
              {BLOOD_GROUPS.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>

            <label className="sr-only" htmlFor="filter-urgency">
              {t.requestForm.urgencyLabel}
            </label>
            <select
              id="filter-urgency"
              value={urgency}
              onChange={(event) => setUrgency(event.target.value)}
              className="field col-span-2 py-2.5 text-[13px] sm:col-span-1"
            >
              <option value="all">{t.board.anyUrgency}</option>
              <option value="CRITICAL">{t.requestForm.urgencyCritical}</option>
              <option value="URGENT">{t.requestForm.urgencyUrgent}</option>
              <option value="NORMAL">{t.requestForm.urgencyNormal}</option>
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
                {t.board.clear}
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      <div className="mt-4 flex items-center justify-between text-[12px] text-slate-500">
        <p className="flex items-center gap-1">
          {t.board.showing}{" "}
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={requests.length}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="font-semibold text-ink"
            >
              {requests.length}
            </motion.span>
          </AnimatePresence>
          {fill(total === 1 ? t.board.ofRequests : t.board.ofRequestsPlural, {
            n: total,
          })}
          {hasFilters ? t.board.withFilters : ""}
        </p>
        <p className="hidden items-center gap-1.5 sm:flex">
          <span className="live-dot text-safe" /> {t.board.autoRefresh}
        </p>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {requests.length === 0 ? (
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
              {t.board.emptyTitle}
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
              {t.board.emptyBody}
            </p>
            <div className="mt-5 flex justify-center gap-2">
              {hasFilters && (
                <button onClick={resetFilters} className="btn btn-outline text-[13px]">
                  {t.board.clearFilters}
                </button>
              )}
              <Link href="/request" className="btn btn-blood text-[13px]">
                {t.board.postARequest} <ArrowRight className="h-4 w-4" />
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
              {requests.map((request) => (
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

      {requests.length > 0 && requests.length < total && (
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={loadMore}
            disabled={loadingMore}
            className="btn btn-outline min-h-11 px-5 text-[13px]"
          >
            {loadingMore
              ? t.board.loading
              : fill(t.board.loadMore, { n: total - requests.length })}
          </button>
        </div>
      )}
    </section>
  );
}
