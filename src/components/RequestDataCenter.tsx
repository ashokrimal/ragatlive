"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useLang } from "./LanguageProvider";
import { useToast } from "./Toast";

export function RequestDataCenter() {
  const { t } = useLang();
  const { showToast } = useToast();
  const rd = t.requestData;
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/verify/phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      if (!res.ok) {
        setError(rd.error);
        return;
      }
      showToast({ title: "Code sent", variant: "success" });
    } catch {
      setError(rd.networkError);
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/verify/phone/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code }),
      });
      if (!res.ok) {
        setError(rd.error);
        return;
      }
      setVerified(true);
    } catch {
      setError(rd.networkError);
    } finally {
      setBusy(false);
    }
  }

  async function exportData() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/requests/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code }),
      });
      if (!res.ok) {
        setError(rd.error);
        return;
      }
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "ragatlive-request-data.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showToast({ title: rd.exported, variant: "success" });
    } catch {
      setError(rd.networkError);
    } finally {
      setBusy(false);
    }
  }

  async function deleteData() {
    if (!window.confirm(rd.deleteConfirm)) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/requests/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code }),
      });
      if (!res.ok) {
        setError(rd.error);
        return;
      }
      showToast({ title: rd.deleted, variant: "success" });
    } catch {
      setError(rd.networkError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card p-5 sm:p-6">
      <h2 className="text-lg font-bold text-ink">{rd.title}</h2>
      <p className="mt-1 text-[13px] text-ink-soft">{rd.intro}</p>
      <div className="mt-4 space-y-3">
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder={rd.phone}
          className="input min-h-11"
        />
        <button type="button" onClick={() => void sendCode()} disabled={busy} className="btn btn-outline min-h-11 px-4 text-[13px]">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {rd.sendCode}
        </button>
        <input
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder={rd.code}
          className="input min-h-11"
        />
        <button type="button" onClick={() => void verify()} disabled={busy} className="btn btn-outline min-h-11 px-4 text-[13px]">
          {rd.verify}
        </button>
        {verified && (
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => void exportData()} disabled={busy} className="btn btn-blood min-h-11 px-4 text-[13px]">
              {rd.export}
            </button>
            <button type="button" onClick={() => void deleteData()} disabled={busy} className="btn btn-outline min-h-11 px-4 text-[13px] text-blood">
              {rd.delete}
            </button>
          </div>
        )}
        {error && <p role="alert" className="text-[13px] font-medium text-blood">{error}</p>}
      </div>
    </section>
  );
}
