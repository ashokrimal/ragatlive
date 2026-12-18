"use client";

import { useState } from "react";
import type { VerifiedHospital } from "@/server/db";
import { useLang } from "./LanguageProvider";

export function VerifiedHospitalsManager({
  initial,
}: {
  initial: VerifiedHospital[];
}) {
  const { t } = useLang();
  const [hospitals, setHospitals] = useState<VerifiedHospital[]>(initial);
  const [name, setName] = useState("");
  const [district, setDistrict] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/hospitals`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({ name, district }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? t.admin.couldNotAddHospital);
        return;
      }
      if (data?.hospital) {
        setHospitals((prev) => [data.hospital, ...prev]);
      }
      setName("");
      setDistrict("");
    } catch {
      setError(t.admin.networkError);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/hospitals?id=${encodeURIComponent(id)}`,
        { method: "DELETE", credentials: "same-origin" },
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.error ?? t.admin.couldNotRemoveHospital);
        return;
      }
      setHospitals((prev) => prev.filter((h) => h.id !== id));
    } catch {
      setError(t.admin.networkError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={add} className="flex flex-col gap-3 sm:flex-row">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t.admin.hospitalName}
          className="flex-1 rounded-lg border border-ink/10 px-3 py-2 text-sm"
          required
        />
        <input
          value={district}
          onChange={(e) => setDistrict(e.target.value)}
          placeholder={t.admin.district}
          className="flex-1 rounded-lg border border-ink/10 px-3 py-2 text-sm"
          required
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-blood px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {t.admin.add}
        </button>
      </form>

      {error && <p className="text-sm text-blood">{error}</p>}

      <ul className="space-y-2">
        {hospitals.length === 0 && (
          <li className="text-sm text-ink-soft">{t.admin.noVerifiedHospitals}</li>
        )}
        {hospitals.map((h) => (
          <li
            key={h.id}
            className="flex items-center justify-between rounded-lg border border-ink/10 px-3 py-2 text-sm"
          >
            <span>
              <strong>{h.name}</strong> — {h.district}
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => remove(h.id)}
              className="text-xs text-blood disabled:opacity-60"
            >
              {t.admin.remove}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
