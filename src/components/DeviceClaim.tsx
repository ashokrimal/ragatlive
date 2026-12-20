"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  ExternalLink,
  Loader2,
  LogOut,
  ShieldCheck,
  Smartphone,
} from "lucide-react";

import { getActiveCountryPack } from "@/data/countries";
import { translateServerMessage } from "@/shared/i18n";
import { buildAvailabilityIcs, type AvailabilitySchedule } from "@/shared/availability";
import type { BloodGroup } from "@/shared/types";
import { isValidPhoneInput } from "@/shared/utils";
import {
  AvailabilityScheduleEditor,
  emptyWeek,
  rowsToSchedule,
  scheduleRowsValid,
  scheduleToRows,
  type DayScheduleRow,
} from "./AvailabilityScheduleEditor";
import { useLang } from "./LanguageProvider";

const COUNTRY = getActiveCountryPack();
import { useToast } from "./Toast";

interface ClaimedDonor {
  id: string;
  name: string;
  bloodGroup: BloodGroup;
  city: string;
  district: string;
  isAvailable: boolean;
  availabilitySchedule?: AvailabilitySchedule;
  availabilityUpdatedAt?: string | null;
  publicListed: boolean;
  donationCount: number;
  lastDonatedAt: string | null;
}

/**
 * Claim this device for a donor account.
 *
 * The phone code proves the number. The server then places a signed, HttpOnly
 * cookie on the device. No MAC address or fingerprint is read: browsers do not
 * expose them, and they are not reliable identifiers.
 */
export function DeviceClaim() {
  const [donor, setDonor] = useState<ClaimedDonor | null>(null);
  const [checking, setChecking] = useState(true);
  const [phone, setPhone] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleRows, setScheduleRows] = useState<DayScheduleRow[]>(emptyWeek());
  const { showToast } = useToast();
  const { lang, t } = useLang();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/donors/claim", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { donor?: ClaimedDonor | null };
        if (!cancelled && data.donor) {
          setDonor(data.donor);
          setScheduleRows(scheduleToRows(data.donor.availabilitySchedule));
        }
      } catch {
        // Offline or no claim: the form stays available.
      } finally {
        if (!cancelled) setChecking(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function sendCode() {
    setError(null);
    if (!isValidPhoneInput(phone)) {
      setError(`Enter a valid ${COUNTRY.demonym} mobile number.`);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/verify/phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Could not send the code.");
        return;
      }
      setOtpSent(true);
      showToast({ title: "Code sent", description: "Check your SMS.", variant: "success" });
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function claim(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(code.trim())) {
      setError("Enter the 6-digit code.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/donors/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code: code.trim() }),
      });
      const data = (await res.json()) as {
        donor?: ClaimedDonor;
        error?: string;
      };
      if (!res.ok || !data.donor) {
        setError(data.error ?? "Could not claim this device.");
        return;
      }
      setDonor(data.donor);
      setScheduleRows(scheduleToRows(data.donor.availabilitySchedule));
      setCode("");
      window.dispatchEvent(new Event("ragat:donor-claimed"));
      showToast({
        title: "Device claimed",
        description: "This device can now manage your donor profile.",
        variant: "success",
      });
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function update(patch: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/donors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as {
        donor?: Partial<ClaimedDonor>;
        error?: string;
      };
      if (!res.ok || !data.donor) {
        setError(data.error ?? "Could not update your profile.");
        return;
      }
      setDonor((current) => (current ? { ...current, ...data.donor } : current));
      if (data.donor.availabilitySchedule !== undefined) {
        setScheduleRows(scheduleToRows(data.donor.availabilitySchedule));
      }
      showToast({ title: "Profile updated", variant: "success" });
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function markDonated() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/donors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ donated: true }),
      });
      const data = (await res.json()) as {
        donor?: Partial<ClaimedDonor>;
        error?: string;
      };
      if (!res.ok || !data.donor) {
        setError(
          translateServerMessage(lang, data.error ?? t.donorForm.errGeneric),
        );
        return;
      }
      setDonor((current) => (current ? { ...current, ...data.donor } : current));
      if (data.donor.availabilitySchedule !== undefined) {
        setScheduleRows(scheduleToRows(data.donor.availabilitySchedule));
      }
      showToast({
        title: t.donorForm.donationRecorded,
        variant: "success",
      });
    } catch {
      setError(t.donorForm.errNetwork);
    } finally {
      setBusy(false);
    }
  }

  async function saveSchedule() {
    if (!scheduleRowsValid(scheduleRows)) {
      setError(t.donorForm.schedule.invalid);
      return;
    }
    const availabilitySchedule = rowsToSchedule(scheduleRows);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/donors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ availabilitySchedule }),
      });
      const data = (await res.json()) as {
        donor?: Partial<ClaimedDonor>;
        error?: string;
      };
      if (!res.ok || !data.donor) {
        setError(translateServerMessage(lang, data.error ?? t.donorForm.schedule.error));
        return;
      }
      setDonor((current) => (current ? { ...current, ...data.donor } : current));
      if (data.donor.availabilitySchedule !== undefined) {
        setScheduleRows(scheduleToRows(data.donor.availabilitySchedule));
      }
      showToast({
        title:
          availabilitySchedule.length === 0
            ? t.donorForm.schedule.cleared
            : t.donorForm.schedule.saved,
        variant: "success",
      });
    } catch {
      setError(t.donorForm.schedule.network);
    } finally {
      setBusy(false);
    }
  }

  function downloadSchedule() {
    const ics = buildAvailabilityIcs(donor?.availabilitySchedule);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "ragatlive-availability.ics";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function clearSchedule() {
    setScheduleRows(emptyWeek());
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/donors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ availabilitySchedule: [] }),
      });
      const data = (await res.json()) as {
        donor?: Partial<ClaimedDonor>;
        error?: string;
      };
      if (!res.ok || !data.donor) {
        setError(translateServerMessage(lang, data.error ?? t.donorForm.schedule.error));
        return;
      }
      setDonor((current) => (current ? { ...current, ...data.donor } : current));
      showToast({ title: t.donorForm.schedule.cleared, variant: "success" });
    } catch {
      setError(t.donorForm.schedule.network);
    } finally {
      setBusy(false);
    }
  }

  async function forget() {
    setBusy(true);
    try {
      await fetch("/api/donors/claim", { method: "DELETE" });
      setDonor(null);
      setPhone("");
      setOtpSent(false);
      setCode("");
      window.dispatchEvent(new Event("ragat:donor-forgotten"));
      showToast({
        title: "Device forgotten",
        description: "This device no longer manages the profile.",
        variant: "success",
      });
    } finally {
      setBusy(false);
    }
  }

  if (checking) return null;

  return (
    <section className="card p-5 sm:p-6" aria-labelledby="device-claim-title">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-safe-soft text-safe">
          <Smartphone className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 id="device-claim-title" className="text-lg font-bold text-ink">
            {donor ? "Your donor profile on this device" : "Claim this device"}
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
            {donor
              ? "This device is linked to your donor account. You can manage availability and the public profile without typing your number again."
              : "Verify your phone once. This device can then manage your donor profile. We do not read a MAC address or fingerprint."}
          </p>
        </div>
      </div>

      {!donor ? (
        <div className="mt-4 space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="claim-phone">
              Registered phone number
            </label>
            <input
              id="claim-phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              inputMode="tel"
              autoComplete="tel"
              placeholder="98XXXXXXXX"
              className="input min-h-11 flex-1"
            />
            <button
              type="button"
              onClick={sendCode}
              disabled={busy || otpSent}
              className="btn btn-outline min-h-11 px-4 text-[13px]"
            >
              {busy && !otpSent ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              {otpSent ? "Code sent" : "Send code"}
            </button>
          </div>

          {otpSent && (
            <form onSubmit={claim} className="flex flex-col gap-2 sm:flex-row">
              <label className="sr-only" htmlFor="claim-code">
                SMS code
              </label>
              <input
                id="claim-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="6-digit code"
                className="input min-h-11 flex-1"
              />
              <button
                type="submit"
                disabled={busy}
                className="btn btn-blood min-h-11 px-4 text-[13px]"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                Claim device
              </button>
            </form>
          )}
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <strong className="text-ink">{donor.name}</strong>
            <span className="rounded-md bg-blood-soft px-2 py-0.5 text-[11px] font-extrabold text-blood">
              {donor.bloodGroup}
            </span>
            <span className="text-ink-soft">
              {donor.city}, {donor.district}
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => update({ isAvailable: !donor.isAvailable })}
              disabled={busy}
              className="btn btn-outline min-h-11 justify-start px-4 text-[13px]"
            >
              <Check className="h-4 w-4 text-safe" />
              {donor.isAvailable
                ? "Pause matching"
                : "I am available to donate"}
            </button>
            <button
              type="button"
              onClick={() => update({ publicListed: !donor.publicListed })}
              disabled={busy}
              className="btn btn-outline min-h-11 justify-start px-4 text-[13px]"
            >
              <Check className="h-4 w-4 text-safe" />
              {donor.publicListed
                ? "Hide from donor directory"
                : "Show in donor directory"}
            </button>
            <button
              type="button"
              onClick={markDonated}
              disabled={busy}
              className="btn btn-outline min-h-11 justify-start px-4 text-[13px]"
            >
              <Check className="h-4 w-4 text-safe" />
              {t.donorForm.markDonated}
            </button>
          </div>

          <div className="rounded-xl border border-line bg-paper px-4 py-3">
            <button
              type="button"
              onClick={() => setScheduleOpen((prev) => !prev)}
              className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-[13px] font-bold text-ink"
              aria-expanded={scheduleOpen}
            >
              {t.donorForm.schedule.title}
              <span className="text-[11px] font-semibold text-blood">
                {scheduleOpen ? "−" : "+"}
              </span>
            </button>
            <p className="mt-0.5 text-[11px] leading-relaxed text-ink-soft">
              {t.donorForm.schedule.hint}
            </p>
            {scheduleOpen && (
              <div className="mt-3 space-y-3">
                <AvailabilityScheduleEditor
                  value={scheduleRows}
                  onChange={setScheduleRows}
                  disabled={busy}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={saveSchedule}
                    disabled={busy}
                    className="btn btn-blood min-h-10 px-4 text-[12px] disabled:opacity-50"
                  >
                    {t.donorForm.schedule.save}
                  </button>
                  <button
                    type="button"
                    onClick={clearSchedule}
                    disabled={busy}
                    className="btn btn-outline min-h-10 px-4 text-[12px] disabled:opacity-50"
                  >
                    {t.donorForm.schedule.clear}
                  </button>
                  <button
                    type="button"
                    onClick={downloadSchedule}
                    className="btn btn-outline min-h-10 px-4 text-[12px]"
                  >
                    {t.donorForm.schedule.export}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            {donor.publicListed && (
              <Link
                href={`/donors/${donor.id}`}
                className="inline-flex min-h-11 items-center gap-1.5 text-[12px] font-bold text-blood underline underline-offset-4"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Open my public profile
              </Link>
            )}
            <button
              type="button"
              onClick={forget}
              disabled={busy}
              className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-ink-soft underline underline-offset-4 hover:text-ink"
            >
              <LogOut className="h-3.5 w-3.5" /> Forget this device
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-[13px] font-medium text-blood">
          {error}
        </p>
      )}
    </section>
  );
}
