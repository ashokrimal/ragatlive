"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, ShieldCheck, Trash2 } from "lucide-react";

import { useLang } from "./LanguageProvider";
import { useToast } from "./Toast";

interface PrivacyDonor {
  id: string;
  name: string;
  bloodGroup: string;
  city: string;
  district: string;
  isAvailable: boolean;
  emailOptIn: boolean;
  whatsappOptIn: boolean;
  smsOptIn: boolean;
  voiceOptIn: boolean;
  predictiveOptIn: boolean;
  alertsPaused: boolean;
  dailyAlertCap: number | null;
  quietHoursStart: number | null;
  quietHoursEnd: number | null;
  alertPlatform: string | null;
  alertDistricts: string[];
  alertBloodGroups: string[];
  publicListed: boolean;
  locationConsent: boolean;
  phoneVerified: boolean;
  emailVerified: boolean;
}

export function PrivacyCenter() {
  const { t } = useLang();
  const pc = t.privacyCenter;
  const { showToast } = useToast();
  const [donor, setDonor] = useState<PrivacyDonor | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);

  const [channel, setChannel] = useState("WHATSAPP");
  const [quietStart, setQuietStart] = useState("");
  const [quietEnd, setQuietEnd] = useState("");
  const [publicListed, setPublicListed] = useState(false);
  const [locationConsent, setLocationConsent] = useState(false);
  const [predictiveOptIn, setPredictiveOptIn] = useState(false);
  const [alertsPaused, setAlertsPaused] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/donors/claim", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { donor?: PrivacyDonor | null };
        if (cancelled || !data.donor) return;
        const d = data.donor;
        setDonor(d);
        setPublicListed(d.publicListed);
        setLocationConsent(d.locationConsent);
        setPredictiveOptIn(d.predictiveOptIn);
        setAlertsPaused(d.alertsPaused);
        setQuietStart(d.quietHoursStart === null ? "" : String(d.quietHoursStart));
        setQuietEnd(d.quietHoursEnd === null ? "" : String(d.quietHoursEnd));
        if (d.alertPlatform) setChannel(d.alertPlatform);
        else if (d.emailOptIn && d.whatsappOptIn) setChannel("BOTH");
        else if (d.emailOptIn) setChannel("EMAIL");
        else setChannel("WHATSAPP");
      } catch {
        // Offline or no claim.
      } finally {
        if (!cancelled) setChecking(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function save() {
    setError(null);
    setBusy(true);
    try {
      const body: Record<string, unknown> = {
        alertChannel: channel === "BOTH" ? "BOTH" : channel,
        alertPlatform: channel === "BOTH" ? null : channel,
        whatsappOptIn: channel === "WHATSAPP" || channel === "BOTH",
        emailOptIn: channel === "EMAIL" || channel === "BOTH",
        smsOptIn: channel === "SMS",
        publicListed,
        locationConsent,
        predictiveOptIn,
        alertsPaused,
        quietHoursStart: quietStart === "" ? null : Number(quietStart),
        quietHoursEnd: quietEnd === "" ? null : Number(quietEnd),
      };
      const res = await fetch("/api/donors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { donor?: PrivacyDonor; error?: string };
      if (!res.ok || !data.donor) {
        setError(data.error ?? pc.saveError);
        return;
      }
      setDonor(data.donor);
      showToast({ title: pc.saved, variant: "success" });
    } catch {
      setError(pc.networkError);
    } finally {
      setBusy(false);
    }
  }

  async function exportData() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/donors/export", { cache: "no-store" });
      if (!res.ok) {
        setError(pc.exportError);
        return;
      }
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "ragatlive-data.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError(pc.exportError);
    } finally {
      setBusy(false);
    }
  }

  async function deleteData() {
    if (!window.confirm(pc.deleteConfirm)) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/donors", { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? pc.deleteError);
        return;
      }
      setDeleted(true);
      setDonor(null);
      showToast({ title: pc.deletedToast, variant: "success" });
    } catch {
      setError(pc.networkError);
    } finally {
      setBusy(false);
    }
  }

  if (checking) return null;

  if (deleted) {
    return (
      <section className="card p-5 sm:p-6">
        <h2 className="text-lg font-bold text-ink">{pc.deletedTitle}</h2>
        <p className="mt-2 text-[13px] text-ink-soft">
                    {pc.deletedBody}
        </p>
        <Link href="/privacy-policy" className="mt-3 inline-flex min-h-11 items-center text-[12px] font-bold text-blood underline underline-offset-4">
          {pc.readPolicy}
        </Link>
      </section>
    );
  }

  if (!donor) {
    return (
      <section className="card p-5 sm:p-6">
        <h2 className="text-lg font-bold text-ink">{pc.claimFirst}</h2>
        <p className="mt-2 text-[13px] text-ink-soft">
          {pc.claimFirstBody}
        </p>
        <Link href="/donor" className="mt-3 inline-flex min-h-11 items-center text-[12px] font-bold text-blood underline underline-offset-4">
          {pc.goToDonor}
        </Link>
      </section>
    );
  }

  return (
    <section className="card p-5 sm:p-6" aria-labelledby="privacy-center-title">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-safe-soft text-safe">
          <ShieldCheck className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 id="privacy-center-title" className="text-lg font-bold text-ink">
            {pc.title}
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
            {pc.intro}
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-5">
        <div>
          <label className="text-[12px] font-bold text-ink" htmlFor="privacy-channel">
            {pc.channel}
          </label>
          <select
            id="privacy-channel"
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            className="input mt-1 min-h-11"
          >
            <option value="WHATSAPP">{pc.whatsapp}</option>
            <option value="EMAIL">{pc.email}</option>
            <option value="BOTH">{pc.both}</option>
            <option value="SMS">{pc.sms}</option>
            <option value="DISCORD">{pc.discord}</option>
            <option value="TELEGRAM">{pc.telegram}</option>
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-[12px] font-bold text-ink" htmlFor="privacy-quiet-start">
              {pc.quietStart}
            </label>
            <input
              id="privacy-quiet-start"
              type="number"
              min={0}
              max={23}
              value={quietStart}
              onChange={(e) => setQuietStart(e.target.value)}
              className="input mt-1 min-h-11"
              placeholder="22"
            />
          </div>
          <div>
            <label className="text-[12px] font-bold text-ink" htmlFor="privacy-quiet-end">
              {pc.quietEnd}
            </label>
            <input
              id="privacy-quiet-end"
              type="number"
              min={0}
              max={23}
              value={quietEnd}
              onChange={(e) => setQuietEnd(e.target.value)}
              className="input mt-1 min-h-11"
              placeholder="7"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="flex items-center gap-2 text-[13px] text-ink">
            <input
              type="checkbox"
              checked={publicListed}
              onChange={(e) => setPublicListed(e.target.checked)}
            />
            {pc.directory}
          </label>
          <label className="flex items-center gap-2 text-[13px] text-ink">
            <input
              type="checkbox"
              checked={locationConsent}
              onChange={(e) => setLocationConsent(e.target.checked)}
            />
            {pc.location}
          </label>
          <label className="flex items-center gap-2 text-[13px] text-ink">
            <input
              type="checkbox"
              checked={predictiveOptIn}
              onChange={(e) => setPredictiveOptIn(e.target.checked)}
            />
            {pc.predictive}
          </label>
          <label className="flex items-center gap-2 text-[13px] text-ink">
            <input
              type="checkbox"
              checked={alertsPaused}
              onChange={(e) => setAlertsPaused(e.target.checked)}
            />
            {pc.paused}
          </label>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void save()}
            disabled={busy}
            className="btn btn-blood min-h-11 px-4 text-[13px]"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {pc.save}
          </button>
          <button
            type="button"
            onClick={() => void exportData()}
            disabled={busy}
            className="btn btn-outline min-h-11 px-4 text-[13px]"
          >
            {pc.export}
          </button>
          <button
            type="button"
            onClick={() => void deleteData()}
            disabled={busy}
            className="btn btn-outline min-h-11 px-4 text-[13px] text-blood"
          >
            <Trash2 className="h-4 w-4" />
            {pc.delete}
          </button>
        </div>

        {error && (
          <p role="alert" className="text-[13px] font-medium text-blood">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
