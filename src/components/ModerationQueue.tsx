"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { fill } from "@/shared/i18n";
import { useLang } from "./LanguageProvider";

interface ModerationItem {
  shortCode: string;
  reportCount: number;
  reasons: string[];
  latestReportAt: string;
  requestStatus: string | null;
  bloodGroup: string | null;
  district: string | null;
  hospitalName: string | null;
}

export function ModerationQueue({
  initial,
}: {
  initial: ModerationItem[];
}) {
  const { t } = useLang();
  const [items, setItems] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);

  async function act(shortCode: string, action: "cancel" | "dismiss") {
    setBusy(shortCode);
    try {
      const res = await fetch("/api/admin/moderation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({ action, shortCode }),
      });
      if (!res.ok) return;
      if (action === "cancel") {
        setItems((prev) =>
          prev.map((it) =>
            it.shortCode === shortCode
              ? { ...it, requestStatus: "CANCELLED" }
              : it,
          ),
        );
      } else {
        setItems((prev) => prev.filter((it) => it.shortCode !== shortCode));
      }
    } finally {
      setBusy(null);
    }
  }

  if (items.length === 0) {
    return (
      <p className="text-sm text-ink-soft">{t.admin.noFlaggedRequests}</p>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div
          key={item.shortCode}
          className="rounded-xl border border-line bg-white p-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-ink">
                {item.shortCode}{" "}
                <span className="text-[11px] font-semibold text-blood">
                  {fill(
                    item.reportCount > 1 ? t.admin.reportMany : t.admin.reportOne,
                    { n: item.reportCount },
                  )}
                </span>
              </p>
              <p className="text-[12px] text-ink-soft">
                {item.bloodGroup ?? "—"} · {item.hospitalName ?? "—"} ·{" "}
                {item.district ?? "—"} · {t.admin.statusPrefix}{" "}
                {item.requestStatus ?? "—"}
              </p>
              <p className="mt-1 text-[11px] text-ink-soft">
                {t.admin.reasons} {item.reasons.join(", ") || "—"}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                disabled={busy === item.shortCode || item.requestStatus === "CANCELLED"}
                onClick={() => act(item.shortCode, "dismiss")}
                className="rounded-lg border border-line px-3 py-1.5 text-[12px] font-semibold text-ink-soft hover:bg-paper disabled:opacity-50"
              >
                {t.admin.dismiss}
              </button>
              <button
                type="button"
                disabled={busy === item.shortCode || item.requestStatus === "CANCELLED"}
                onClick={() => act(item.shortCode, "cancel")}
                className="rounded-lg bg-blood px-3 py-1.5 text-[12px] font-semibold text-white disabled:opacity-50"
              >
                {busy === item.shortCode ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : item.requestStatus === "CANCELLED" ? (
                  t.admin.takenDown
                ) : (
                  t.admin.takeDown
                )}
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
