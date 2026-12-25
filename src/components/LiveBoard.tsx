"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowRight,
  Droplet,
  Map as MapIcon,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { getActiveCountryPack } from "@/data/countries";
const COUNTRY = getActiveCountryPack();
const DISTRICTS = COUNTRY.districts;
const PROVINCES = COUNTRY.provinces;
import type { BoardTab } from "@/shared/request-filters";
import { BLOOD_GROUPS, type PublicRequest } from "@/shared/types";
import { cn } from "@/shared/utils";
import { fill } from "@/shared/i18n";
import { FOCUS_BOARD_SEARCH_EVENT } from "./GlobalShortcuts";
import { useLang } from "./LanguageProvider";
import {
  loadOfflineBoard,
  saveOfflineBoard,
} from "@/shared/offline-board";
import { EASE } from "./Motion";
import { RequestCard } from "./RequestCard";

export interface BoardStats {
  activeRequests: number;
  criticalRequests: number;
  closedRequests: number;
  expiredRequests: number;
  cancelledRequests: number;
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

// The map is optional and lazy-loaded, so a low-bandwidth visitor can use the
// board without downloading the map code until they ask for it.
const RequestMap = dynamic(
  () => import("./RequestMap").then((module) => module.RequestMap),
  {
    ssr: false,
    loading: () => (
      <div
        className="mt-4 h-56 animate-pulse rounded-xl border border-line bg-paper"
        aria-hidden
      />
    ),
  },
);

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
  initialNow,
}: {
  initialRequests: PublicRequest[];
  initialStats: BoardStats;
  initialTotal: number;
  initialNow: number;
}) {
  const [requests, setRequests] = useState(initialRequests);
  const [stats, setStats] = useState(initialStats);
  const [total, setTotal] = useState(initialTotal);
  const [district, setDistrict] = useState("all");
  const [bloodGroup, setBloodGroup] = useState("all");
  const [urgency, setUrgency] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showMap, setShowMap] = useState(false);
  const [tab, setTab] = useState<BoardTab>("active");
  const [now, setNow] = useState(initialNow);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  // Start online on both server and client, then read the real state in an
  // effect. Reading navigator.onLine during render can differ between the
  // server and the browser and causes a hydration mismatch.
  const [offline, setOffline] = useState(false);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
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
      saveOfflineBoard({
        requests: data.requests,
        stats: data.stats,
        total: data.total,
      });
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
    const updateStatus = () => setOffline(!navigator.onLine);
    updateStatus();
    window.addEventListener("online", updateStatus);
    window.addEventListener("offline", updateStatus);
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      const cached = loadOfflineBoard();
      if (cached) {
        setRequests(cached.requests as PublicRequest[]);
        setStats(cached.stats as BoardStats);
        setTotal(cached.total);
        setCachedAt(cached.savedAt);
      }
    }
    return () => {
      window.removeEventListener("online", updateStatus);
      window.removeEventListener("offline", updateStatus);
    };
  }, []);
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
      if (document.visibilityState === "visible" && navigator.onLine) void refresh();
    }, 10_000);
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    const onVisible = () => {
      if (document.visibilityState === "visible" && navigator.onLine) void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(interval);
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  useEffect(() => {
    const focusSearch = () => {
      const el = searchInputRef.current;
      if (!el) return;
      el.scrollIntoView({
        behavior: reduce ? "auto" : "smooth",
        block: "center",
      });
      el.focus({ preventScroll: true });
    };

    window.addEventListener(FOCUS_BOARD_SEARCH_EVENT, focusSearch);

    const params = new URLSearchParams(window.location.search);
    if (params.get("focus") === "search") {
      focusSearch();
      params.delete("focus");
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`;
      window.history.replaceState(null, "", nextUrl);
    }

    return () => {
      window.removeEventListener(FOCUS_BOARD_SEARCH_EVENT, focusSearch);
    };
  }, [reduce]);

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

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleRequests = normalizedQuery
    ? requests.filter((r) => {
        const haystack = [
          r.hospitalName,
          r.city,
          r.district,
          r.bloodGroup,
          r.shortCode,
          r.patientName ?? "",
          r.notes ?? "",
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(normalizedQuery);
      })
    : requests;

  const hasFilters =
    district !== "all" ||
    bloodGroup !== "all" ||
    urgency !== "all" ||
    normalizedQuery.length > 0;
  const activeCount = stats.activeRequests;
  const fulfilledCount = stats.fulfilledTotal;
  const expiredCount = stats.expiredRequests;
  const cancelledCount = stats.cancelledRequests ?? 0;
  const closedCount = stats.closedRequests;
  const activeEmpty = tab === "active" && !hasFilters;

  function resetFilters() {
    setDistrict("all");
    setBloodGroup("all");
    setUrgency("all");
    setSearchQuery("");
  }

  return (
    <section id="board" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-blood">
            {t.board.liveAcrossNepal}
          </p>
          <h2 className="font-display mt-1.5 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {t.board.title}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="btn btn-outline min-h-11 px-3.5 text-[13px]"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
              aria-hidden
            />
            {t.board.refresh}
          </button>
          <Link href="/request" className="btn btn-blood min-h-11 px-4 text-[13px]">
            <Plus className="h-4 w-4" aria-hidden />
            {t.board.postRequest}
          </Link>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-1 rounded-xl border border-line bg-white p-1 min-[390px]:flex min-[390px]:items-center">
        {(
          [
            ["active", fill(t.board.tabActive, { n: activeCount })],
            ["fulfilled", fill(t.board.tabFulfilled, { n: fulfilledCount })],
            ["expired", fill(t.board.tabExpired, { n: expiredCount })],
            ["cancelled", fill(t.board.tabCancelled, { n: cancelledCount })],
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
                "relative flex-1 min-h-11 whitespace-nowrap rounded-lg px-3 py-2 text-[13px] font-semibold tabular transition-colors",
                active ? "text-white" : "text-ink-soft hover:bg-paper hover:text-ink",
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

      {offline && (
        <div className="mt-4 rounded-xl border border-line bg-paper px-4 py-3 text-[13px] text-ink-soft">
          {t.common.offlineBoardCached}
          {cachedAt ? ` ${new Date(cachedAt).toLocaleTimeString()}` : ""}.
        </div>
      )}

      <motion.div
        layout
        className="mt-3 rounded-xl border border-line bg-white p-3 sm:p-4"
      >
        <div className="relative mb-3">
          <label className="sr-only" htmlFor="board-search">
            {t.board.searchPlaceholder}
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft"
            aria-hidden
          />
          <input
            ref={searchInputRef}
            id="board-search"
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={t.board.searchPlaceholder}
            className="field min-h-11 py-2 pl-9 pr-11 text-[13px]"
          />
          <kbd
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-line bg-paper px-1.5 py-0.5 font-mono text-[11px] font-medium text-ink-soft sm:pointer-fine:inline-flex"
          >
            /
          </kbd>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="flex shrink-0 items-center gap-2 text-xs font-semibold text-ink-soft sm:w-24">
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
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
              className="field min-h-11 py-2 text-[13px]"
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
              className="field min-h-11 py-2 text-[13px]"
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
              className="field col-span-2 min-h-11 py-2 text-[13px] sm:col-span-1"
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
                className="shrink-0 whitespace-nowrap text-xs font-semibold text-blood underline-offset-4 hover:underline"
              >
                {t.board.clear}
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      <div className="mt-3">
        <button
          type="button"
          onClick={() => setShowMap((open) => !open)}
          aria-expanded={showMap}
          aria-controls="request-map-panel"
          className="btn btn-outline min-h-11 px-3.5 text-[13px]"
        >
          <MapIcon className="h-3.5 w-3.5" aria-hidden />
          {showMap ? t.board.hideMap : t.board.showMap}
        </button>
      </div>

      {showMap && (
        <div id="request-map-panel">
          <RequestMap requests={visibleRequests} />
        </div>
      )}

      <div className="mt-4 flex items-center justify-between text-xs text-ink-soft">
        <p className="flex items-center gap-1 tabular">
          {t.board.showing}{" "}
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={visibleRequests.length}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="font-semibold text-ink"
            >
              {visibleRequests.length}
            </motion.span>
          </AnimatePresence>
          {" "}
          {fill(total === 1 ? t.board.ofRequests : t.board.ofRequestsPlural, {
            n: total,
          })}
          {hasFilters ? t.board.withFilters : ""}
        </p>
        <p className="hidden items-center gap-1.5 sm:flex">
          {t.board.autoRefresh}
          {updatedAt && (
            <>
              {" · "}
              {fill(t.board.synced, {
                time: new Date(updatedAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              })}
            </>
          )}
        </p>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {visibleRequests.length === 0 ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="mt-4 rounded-2xl border border-dashed border-line bg-white px-6 py-16 text-center"
          >
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-blood-soft text-blood">
              <Droplet className="h-5 w-5" aria-hidden />
            </span>
            <h3 className="font-display mt-4 text-lg font-bold text-ink">
              {activeEmpty ? t.board.emptyActiveTitle : t.board.emptyTitle}
            </h3>
            <p className="mx-auto mt-1.5 max-w-sm text-sm text-ink-soft">
              {activeEmpty ? t.board.emptyActiveBody : t.board.emptyBody}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2.5">
              {hasFilters && (
                <button onClick={resetFilters} className="btn btn-outline text-[13px]">
                  {t.board.clearFilters}
                </button>
              )}
              <Link
                href="/blood-banks"
                className={activeEmpty ? "btn btn-blood text-[13px]" : "btn btn-outline text-[13px]"}
              >
                {t.board.callBloodBank}
              </Link>
              <Link
                href="/request"
                className={activeEmpty ? "btn btn-outline text-[13px]" : "btn btn-blood text-[13px]"}
              >
                {t.board.postARequest} <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link href="/donor" className="btn btn-outline text-[13px]">
                {t.board.becomeDonor}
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
              {visibleRequests.map((request) => (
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
