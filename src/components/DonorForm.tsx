"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BellRing,
  Check,
  Droplet,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { DISTRICTS, PROVINCES } from "@/data/nepal-locations";
import { BLOOD_GROUPS, type BloodGroup } from "@/lib/types";
import { cn } from "@/lib/utils";

interface DonorResult {
  name: string;
  bloodGroup: BloodGroup;
  city: string;
  district: string;
  isAvailable: boolean;
  eligibleNow: boolean;
}

export function DonorForm() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [bloodGroup, setBloodGroup] = useState<BloodGroup | "">("");
  const [district, setDistrict] = useState("");
  const [city, setCity] = useState("");
  const [donatedRecently, setDonatedRecently] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<DonorResult | null>(null);
  const [available, setAvailable] = useState(true);
  const [toggling, setToggling] = useState(false);

  const districtInfo = DISTRICTS.find((d) => d.name === district);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const next: Record<string, string> = {};
    if (!bloodGroup) next.bloodGroup = "Choose your blood group.";
    if (!district) next.district = "Choose your district.";
    if (!/^(?:\+?977)?[\s-]?9[678]\d{8}$/.test(phone.replace(/\s/g, "")))
      next.contactPhone = "Enter a valid Nepali mobile number.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/donors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          contactPhone: phone,
          bloodGroup,
          district,
          city: city || districtInfo?.cities[0] || district,
          donatedRecently,
        }),
      });
      const data = (await res.json()) as {
        donor?: DonorResult & { eligibleNow: boolean };
        error?: string;
        errors?: Record<string, string>;
      };
      if (!res.ok || !data.donor) {
        setErrors(data.errors ?? {});
        setFormError(data.error ?? "Could not save your details. Try again.");
        return;
      }
      setResult(data.donor);
      setAvailable(data.donor.isAvailable);
    } catch {
      setFormError("Network error — check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleAvailability() {
    setToggling(true);
    try {
      const res = await fetch("/api/donors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contactPhone: phone, isAvailable: !available }),
      });
      if (res.ok) setAvailable((value) => !value);
    } finally {
      setToggling(false);
    }
  }

  if (result) {
    return (
      <div className="card overflow-hidden">
        <div className="bg-gradient-to-br from-[#16a34a] to-[#15803d] p-6 text-white">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-white/15">
            <Check className="h-5 w-5" strokeWidth={3} />
          </span>
          <h2 className="mt-3 text-xl font-extrabold">You&apos;re on the donor list.</h2>
          <p className="mt-1 text-[13px] text-green-50/90">
            {result.bloodGroup} donor · {result.city}, {result.district}
          </p>
        </div>

        <div className="space-y-4 p-6">
          <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-paper px-4 py-3">
            <div>
              <p className="flex items-center gap-1.5 text-[13px] font-bold text-ink">
                <BellRing className="h-4 w-4 text-safe" />
                Available to donate
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {available
                  ? "Your details are used to match requests in your district. Your number is never published."
                  : "Paused — you won't be matched with new requests."}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={available}
              aria-label="Toggle donor availability"
              onClick={toggleAvailability}
              disabled={toggling}
              className={cn(
                "relative h-7 w-12 shrink-0 rounded-full transition",
                available ? "bg-safe" : "bg-slate-300",
                toggling && "opacity-60",
              )}
            >
              <span
                className={cn(
                  "absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all",
                  available ? "left-6" : "left-1",
                )}
              />
            </button>
          </div>

          {!result.eligibleNow && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[12px] leading-relaxed text-amber-900">
              <Droplet className="mt-0.5 h-4 w-4 shrink-0" />
              You told us you donated in the last 90 days, so you&apos;ll be
              left out of matching until the cooldown ends. Thank you for
              donating.
            </div>
          )}

          <div className="flex items-start gap-2 text-[12px] leading-relaxed text-slate-500">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-safe" />
            Your number is never shown publicly. It is only used to match you with
            a compatible request in your district.
          </div>

          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            <Link href="/" className="btn btn-blood flex-1 text-[13px]">
              See live requests
            </Link>
            <Link href="/whatsapp" className="btn btn-outline flex-1 text-[13px]">
              WhatsApp bot
            </Link>
          </div>
          <button
            type="button"
            onClick={() => {
              setResult(null);
              setName("");
              setPhone("");
              setBloodGroup("");
              setDistrict("");
              setCity("");
              setDonatedRecently(false);
            }}
            className="text-[12px] font-medium text-slate-400 underline hover:text-slate-600"
          >
            Register another donor
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card p-5 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="donor-name">
            Name <span className="font-normal normal-case">(optional)</span>
          </label>
          <input
            id="donor-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Name, if you want it shown"
            className="field"
          />
        </div>
        <div>
          <label className="label" htmlFor="donor-phone">
            Mobile / WhatsApp number
          </label>
          <div className="flex overflow-hidden rounded-xl border border-slate-300 bg-white focus-within:border-blood focus-within:ring-3 focus-within:ring-blood/15">
            <span className="flex items-center border-r border-slate-200 bg-slate-50 px-3 text-[13px] font-semibold text-slate-500">
              +977
            </span>
            <input
              id="donor-phone"
              inputMode="numeric"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="98XXXXXXXX"
              className="h-11 w-full border-0 px-3 text-[15px] outline-none placeholder:text-slate-400"
            />
          </div>
          {errors.contactPhone && <FieldError message={errors.contactPhone} />}
        </div>
      </div>

      <div className="mt-5">
        <span className="label">Your blood group</span>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
          {BLOOD_GROUPS.map((group) => {
            const selected = bloodGroup === group;
            return (
              <button
                key={group}
                type="button"
                onClick={() => setBloodGroup(group)}
                aria-pressed={selected}
                className={cn(
                  "flex h-12 items-center justify-center rounded-xl border text-[14px] font-extrabold transition",
                  selected
                    ? "border-blood bg-blood text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blood/40 hover:bg-blood-soft",
                )}
              >
                {group}
              </button>
            );
          })}
        </div>
        {errors.bloodGroup && <FieldError message={errors.bloodGroup} />}
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="donor-district">
            District
          </label>
          <select
            id="donor-district"
            value={district}
            onChange={(event) => {
              setDistrict(event.target.value);
              setCity("");
            }}
            className="field"
          >
            <option value="">Select district</option>
            {PROVINCES.map((province) => (
              <optgroup key={province} label={province}>
                {DISTRICTS.filter((d) => d.province === province).map((d) => (
                  <option key={d.name} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {errors.district && <FieldError message={errors.district} />}
        </div>
        <div>
          <label className="label" htmlFor="donor-city">
            City / town
          </label>
          <input
            id="donor-city"
            list="donor-city-options"
            value={city}
            onChange={(event) => setCity(event.target.value)}
            placeholder={districtInfo?.cities[0] ?? "e.g. Butwal"}
            className="field"
          />
          <datalist id="donor-city-options">
            {(districtInfo?.cities ?? []).map((option) => (
              <option key={option} value={option} />
            ))}
          </datalist>
        </div>
      </div>

      <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-paper px-3.5 py-3">
        <input
          type="checkbox"
          checked={donatedRecently}
          onChange={(event) => setDonatedRecently(event.target.checked)}
          className="mt-0.5 h-4 w-4 accent-[#dc2626]"
        />
        <span className="text-[12px] leading-relaxed text-slate-600">
          I donated whole blood in the last 90 days — leave me out of matching
          until I&apos;m eligible again.
        </span>
      </label>

      {formError && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-[12px] text-red-700">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {formError}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="btn btn-blood mt-5 min-h-12 w-full text-[14px] disabled:opacity-70"
      >
        {submitting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Droplet className="h-4 w-4" />
        )}
        {submitting ? "Saving…" : "Register as a donor"}
      </button>
      <p className="mt-2 text-center text-[11px] text-slate-400">
        No account. You can pause matching any time.
      </p>
    </form>
  );
}

function FieldError({ message }: { message: string }) {
  return (
    <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-red-600">
      <AlertCircle className="h-3 w-3" />
      {message}
    </p>
  );
}

export function ManageAlerts() {
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<"pause" | "resume" | null>(null);

  async function update(isAvailable: boolean) {
    setBusy(isAvailable ? "resume" : "pause");
    setMessage(null);
    try {
      const res = await fetch("/api/donors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contactPhone: phone, isAvailable }),
      });
      const data = (await res.json()) as {
        donor?: { name: string; isAvailable: boolean };
        error?: string;
      };
      if (!res.ok || !data.donor) {
        setMessage(data.error ?? "Could not update your details.");
        return;
      }
      setMessage(
        data.donor.isAvailable
          ? "Matching is back on — requests in your district can include you."
          : "Matching paused. You can turn it back on any time.",
      );
    } catch {
      setMessage("Network error — try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-[12px] font-bold text-ink">Already registered?</p>
      <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
        Pause or resume matching with the number you registered.
      </p>
      <input
        inputMode="numeric"
        value={phone}
        onChange={(event) => setPhone(event.target.value)}
        placeholder="98XXXXXXXX"
        className="field mt-2.5 h-10 text-[13px]"
      />
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={() => update(false)}
          disabled={!phone || busy !== null}
          className="btn btn-outline min-h-9 flex-1 px-2 text-[12px] disabled:opacity-50"
        >
          {busy === "pause" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          Pause
        </button>
        <button
          type="button"
          onClick={() => update(true)}
          disabled={!phone || busy !== null}
          className="btn btn-outline min-h-9 flex-1 px-2 text-[12px] disabled:opacity-50"
        >
          {busy === "resume" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          Resume
        </button>
      </div>
      {message && (
        <p className="mt-2 text-[11px] leading-relaxed text-slate-600">{message}</p>
      )}
    </div>
  );
}
