"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { DRAFT_KEYS, clearFormDraft } from "@/features/forms/draft";
import {
  flushOfflineRequestQueue,
  loadOfflineQueue,
  notifyOfflineQueueChanged,
  OFFLINE_QUEUE_EVENT,
} from "@/shared/offline-board";
import { fill, translateServerMessage } from "@/shared/i18n";
import {
  posterStatusPath,
  savePosterToken,
} from "@/features/requests/poster-access";
import { useLang } from "./LanguageProvider";

interface SentRequest {
  id: string;
  shortCode: string;
  token: string;
}

/**
 * Flush saved offline requests from any page, once the connection is back.
 * Shows the pending count and the result so a saved request is never silent.
 */
export function OfflineRequestSync() {
  const { lang, t } = useLang();
  const [pending, setPending] = useState(0);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<SentRequest[]>([]);
  const [rejectedError, setRejectedError] = useState<string | null>(null);
  const [expiredCount, setExpiredCount] = useState(0);
  const flushingRef = useRef(false);

  const runFlush = useCallback(async () => {
    if (flushingRef.current) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setPending(loadOfflineQueue().length);
      return;
    }
    flushingRef.current = true;
    setSending(true);
    try {
      const result = await flushOfflineRequestQueue();
      const delivered = result.sent.map((item) => {
        const token = item.closeToken?.trim() ?? "";
        if (token && typeof window !== "undefined") {
          savePosterToken(window.sessionStorage, item.shortCode, token);
        }
        return { id: item.id, shortCode: item.shortCode, token };
      });
      if (delivered.length > 0) {
        if (typeof window !== "undefined") {
          clearFormDraft(window.localStorage, DRAFT_KEYS.request);
        }
        setSent((prev) => [...prev, ...delivered].slice(-3));
        notifyOfflineQueueChanged();
      }
      if (result.rejected.length > 0) {
        setRejectedError(result.rejected[0]?.error ?? "");
      }
      if (result.expired > 0) setExpiredCount(result.expired);
      setPending(result.remaining);
    } finally {
      flushingRef.current = false;
      setSending(false);
    }
  }, []);

  useEffect(() => {
    setPending(loadOfflineQueue().length);

    const onOnline = () => {
      setPending(loadOfflineQueue().length);
      void runFlush();
    };
    const onQueueChange = () => setPending(loadOfflineQueue().length);
    const onVisible = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        void runFlush();
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (
        event.key === null ||
        event.key === "ragatlive.offlineRequestQueue.v1"
      ) {
        setPending(loadOfflineQueue().length);
      }
    };

    if (navigator.onLine && loadOfflineQueue().length > 0) void runFlush();
    window.addEventListener("online", onOnline);
    window.addEventListener(OFFLINE_QUEUE_EVENT, onQueueChange);
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener(OFFLINE_QUEUE_EVENT, onQueueChange);
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [runFlush]);

  if (
    pending === 0 &&
    sent.length === 0 &&
    !rejectedError &&
    expiredCount === 0 &&
    !sending
  ) {
    return null;
  }

  const hasResult =
    sent.length > 0 || Boolean(rejectedError) || expiredCount > 0;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-line bg-[#fff7e5] px-4 py-2 text-[12px] text-ink"
    >
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="flex items-center gap-1.5 font-medium">
          {sending ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blood" aria-hidden />
              {t.common.offlineQueuedSending}
            </>
          ) : pending > 0 ? (
            <>
              <RefreshCw className="h-3.5 w-3.5 text-blood" aria-hidden />
              {pending === 1
                ? t.common.offlineQueuedPendingOne
                : fill(t.common.offlineQueuedPending, { n: pending })}
            </>
          ) : sent.length > 0 ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 text-safe" aria-hidden />
              {t.common.offlineQueuedSent}
            </>
          ) : expiredCount > 0 && !rejectedError ? (
            <>
              <AlertCircle className="h-3.5 w-3.5 text-blood" aria-hidden />
              {t.common.offlineQueuedExpired}
            </>
          ) : (
            <>
              <AlertCircle className="h-3.5 w-3.5 text-blood" aria-hidden />
              {t.common.offlineQueuedNotSent}
            </>
          )}
        </span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {sent.map((item) => (
            <Link
              key={item.id}
              href={posterStatusPath(item.shortCode, item.token, true)}
              className="inline-flex min-h-9 items-center font-semibold text-blood underline"
            >
              {t.common.offlineQueuedView} {item.shortCode}
            </Link>
          ))}
          {pending > 0 && !sending && (
            <button
              type="button"
              onClick={() => void runFlush()}
              className="inline-flex min-h-9 items-center font-semibold text-blood underline"
            >
              {t.common.tryAgain}
            </button>
          )}
          {hasResult && !sending && pending === 0 && (
            <button
              type="button"
              onClick={() => {
                setSent([]);
                setRejectedError(null);
                setExpiredCount(0);
              }}
              className="inline-flex min-h-9 items-center font-semibold text-ink-soft underline"
            >
              {t.common.offlineQueuedDismiss}
            </button>
          )}
        </span>
      </div>
      {rejectedError !== null && (
        <p className="mx-auto mt-1 max-w-5xl text-blood-dark">
          {fill(t.common.offlineQueuedRejected, {
            reason: translateServerMessage(
              lang,
              rejectedError || t.requestForm.errGeneric,
            ),
          })}
        </p>
      )}
      {expiredCount > 0 &&
        (sending || pending > 0 || sent.length > 0 || rejectedError !== null) && (
          <p className="mx-auto mt-1 max-w-5xl text-blood-dark">
            {t.common.offlineQueuedExpired}
          </p>
        )}
    </div>
  );
}
