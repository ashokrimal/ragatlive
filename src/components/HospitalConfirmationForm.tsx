"use client";

import { useState } from "react";
import { useLang } from "./LanguageProvider";

export function HospitalConfirmationForm({
  code,
  token,
  initialConfirmed,
  initialName,
  initialRole,
}: {
  code: string;
  token: string;
  initialConfirmed: boolean;
  initialName: string | null;
  initialRole: string | null;
}) {
  const { t } = useLang();
  const [name, setName] = useState(initialName ?? "");
  const [role, setRole] = useState(initialRole ?? "");
  const [status, setStatus] = useState<
    "idle" | "submitting" | "done" | "error"
  >(initialConfirmed ? "done" : "idle");
  const [error, setError] = useState<string | null>(null);
  const [confirmedBy, setConfirmedBy] = useState<{
    name: string | null;
    role: string | null;
  }>({ name: initialName, role: initialRole });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    setError(null);
    try {
      const res = await fetch(
        `/api/requests/${encodeURIComponent(code)}/confirm-hospital`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, name, role }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? t.admin.networkError);
        setStatus("idle");
        return;
      }
      setConfirmedBy({ name, role });
      setStatus("done");
    } catch {
      setError(t.admin.networkError);
      setStatus("idle");
    }
  }

  if (status === "done") {
    return (
      <div className="rounded-lg border border-ink/10 bg-paper p-4 text-sm">
        <p className="font-semibold text-ink">
          {t.admin.hospitalConfirmedThanks}
        </p>
        {(confirmedBy.name || confirmedBy.role) && (
          <p className="mt-1 text-ink-soft">
            {confirmedBy.name}
            {confirmedBy.role ? ` — ${confirmedBy.role}` : ""}
          </p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <label className="block text-sm font-medium text-ink">
          {t.admin.hospitalConfirmerName}
        </label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-1 w-full rounded-lg border border-ink/10 px-3 py-2 text-sm"
          required
          maxLength={120}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-ink">
          {t.admin.hospitalConfirmerRole}
        </label>
        <input
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="mt-1 w-full rounded-lg border border-ink/10 px-3 py-2 text-sm"
          required
          maxLength={120}
        />
      </div>
      {error && <p className="text-sm text-blood">{error}</p>}
      <button
        type="submit"
        disabled={status === "submitting"}
        className="rounded-lg bg-blood px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
      >
        {status === "submitting"
          ? t.admin.hospitalConfirming
          : t.admin.hospitalConfirmButton}
      </button>
    </form>
  );
}