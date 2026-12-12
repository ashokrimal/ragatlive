"use client";

import Link from "next/link";
import { useState } from "react";

type Props = {
  code: string;
  token: string;
};

export function RenewRequestForm({ code, token }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function renew() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/requests/${encodeURIComponent(code)}/renew`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not renew this request.");
        return;
      }
      setDone(true);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-xl border border-safe/30 bg-safe/5 p-4">
        <p className="text-sm font-bold text-ink">This request is active for 24 more hours.</p>
        <p className="mt-1 text-[12px] text-ink-soft">
          The live link and the contact number stay the same.
        </p>
        <Link
          href={`/r/${code}`}
          className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-blood px-4 text-sm font-bold text-white hover:bg-blood-dark"
        >
          Open the live request
        </Link>
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={renew}
        disabled={busy}
        className="inline-flex min-h-11 items-center rounded-lg bg-blood px-4 text-sm font-bold text-white hover:bg-blood-dark disabled:opacity-60"
      >
        {busy ? "Renewing…" : "Renew for 24 hours"}
      </button>
      {error && (
        <p className="mt-2 text-[12px] font-medium text-blood" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
