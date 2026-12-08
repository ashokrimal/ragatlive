"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2, MailX } from "lucide-react";
import { useLang } from "./LanguageProvider";
import { fill } from "@/shared/i18n";

export function UnsubscribeClient({ token }: { token: string }) {
  const { t } = useLang();
  const [busy, setBusy] = useState(false);
  const [doneEmail, setDoneEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function confirmOptOut() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/donors/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        emailMasked?: string | null;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? t.unsubscribe.errorGeneric);
        return;
      }
      setDoneEmail(data.emailMasked ?? "your email");
    } catch {
      setError(t.unsubscribe.errorGeneric);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card mx-auto max-w-lg p-6 sm:p-8">
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
        {t.unsubscribe.eyebrow}
      </p>

      {!token ? (
        <div className="mt-4 space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-blood/25 bg-blush px-4 py-3 text-[13px] text-blood-dark">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{t.unsubscribe.missingToken}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/donor" className="btn btn-blood text-[13px]">
              {t.unsubscribe.backToDonor}
            </Link>
            <Link href="/" className="btn btn-outline text-[13px]">
              {t.unsubscribe.backToBoard}
            </Link>
          </div>
        </div>
      ) : doneEmail ? (
        <div className="mt-4 space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-safe/25 bg-safe-soft px-4 py-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-safe" />
            <div>
              <h1 className="text-lg font-extrabold text-ink">
                {t.unsubscribe.doneTitle}
              </h1>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                {fill(t.unsubscribe.doneBody, { email: doneEmail })}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/donor" className="btn btn-outline text-[13px]">
              {t.unsubscribe.backToDonor}
            </Link>
            <Link href="/" className="btn btn-blood text-[13px]">
              {t.unsubscribe.backToBoard}
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blood-soft text-blood">
              <MailX className="h-5 w-5" />
            </span>
            <h1 className="text-xl font-extrabold tracking-tight text-ink">
              {t.unsubscribe.title}
            </h1>
          </div>
          <p className="text-[14px] leading-relaxed text-ink-soft">
            {t.unsubscribe.lead}
          </p>
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-blood/25 bg-blush px-3 py-2.5 text-[12px] font-medium text-blood-dark">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={confirmOptOut}
              disabled={busy}
              className="btn btn-blood min-h-11 text-[13px] disabled:opacity-70"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <MailX className="h-4 w-4" />
              )}
              {busy ? t.unsubscribe.confirming : t.unsubscribe.confirmButton}
            </button>
            <Link href="/donor" className="btn btn-outline min-h-11 text-[13px]">
              {t.unsubscribe.backToDonor}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
