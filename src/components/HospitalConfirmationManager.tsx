"use client";

import { useState } from "react";
import { useLang } from "./LanguageProvider";

export function HospitalConfirmationManager() {
  const { t } = useLang();
  const [code, setCode] = useState("");
  const [link, setLink] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function issue(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setLink(null);
    setExpiresAt(null);
    try {
      const res = await fetch("/api/admin/hospital-confirmations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? t.admin.networkError);
        return;
      }
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      setLink(`${origin}/r/${code.trim().toUpperCase()}/confirm-hospital?token=${data.token}`);
      setExpiresAt(data.expiresAt ?? null);
    } catch {
      setError(t.admin.networkError);
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/hospital-confirmations", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? t.admin.networkError);
        return;
      }
      setLink(null);
      setExpiresAt(null);
    } catch {
      setError(t.admin.networkError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={issue} className="flex flex-col gap-3 sm:flex-row">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder={t.admin.hospitalConfirmationCodePlaceholder}
          className="flex-1 rounded-lg border border-ink/10 px-3 py-2 text-sm"
          required
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-blood px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {t.admin.hospitalConfirmationIssue}
        </button>
        <button
          type="button"
          disabled={busy || !code.trim()}
          onClick={revoke}
          className="rounded-lg border border-ink/10 px-4 py-2 text-sm font-semibold text-ink disabled:opacity-60"
        >
          {t.admin.hospitalConfirmationRevoke}
        </button>
      </form>

      {error && <p className="text-sm text-blood">{error}</p>}

      {link && (
        <div className="rounded-lg border border-ink/10 bg-paper p-3 text-sm">
          <p className="font-semibold text-ink">
            {t.admin.hospitalConfirmationLinkReady}
          </p>
          <p className="mt-1 break-all text-ink-soft">{link}</p>
          {expiresAt && (
            <p className="mt-1 text-xs text-ink-soft">
              {t.admin.hospitalConfirmationExpires}: {expiresAt}
            </p>
          )}
        </div>
      )}
    </div>
  );
}