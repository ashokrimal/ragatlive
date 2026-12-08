"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  Loader2,
  Lock,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { DISTRICTS, PROVINCES } from "@/data/nepal-locations";
import { BLOOD_GROUPS, URGENCIES, type BloodGroup, type Urgency } from "@/shared/types";
import { cn } from "@/shared/utils";
import { translateServerMessage } from "@/shared/i18n";
import { useLang } from "./LanguageProvider";

interface FormState {
  bloodGroup: BloodGroup | "";
  unitsNeeded: number;
  urgency: Urgency;
  district: string;
  city: string;
  hospitalName: string;
  contactPhone: string;
  patientName: string;
  notes: string;
  /** Honeypot: invisible to a person, so only a bot ever fills it in. */
  website: string;
}

export function RequestForm() {
  const router = useRouter();
  const { lang, t } = useLang();

  // Labels follow the reader's language; the values sent to the API stay
  // CRITICAL / URGENT / NORMAL.
  const urgencyInfo: Record<Urgency, { label: string; hint: string }> = {
    CRITICAL: {
      label: t.requestForm.urgencyCritical,
      hint: t.requestForm.urgencyCriticalHint,
    },
    URGENT: {
      label: t.requestForm.urgencyUrgent,
      hint: t.requestForm.urgencyUrgentHint,
    },
    NORMAL: {
      label: t.requestForm.urgencyNormal,
      hint: t.requestForm.urgencyNormalHint,
    },
  };
  const [form, setForm] = useState<FormState>({
    bloodGroup: "",
    unitsNeeded: 1,
    urgency: "URGENT",
    district: "",
    city: "",
    hospitalName: "",
    contactPhone: "",
    patientName: "",
    notes: "",
    website: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Phone verification (OTP) state. Verification is optional but boosts trust.
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpError, setOtpError] = useState<string | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [verifiedPhone, setVerifiedPhone] = useState("");

  const districtInfo = useMemo(
    () => DISTRICTS.find((d) => d.name === form.district),
    [form.district],
  );

  const hospitalOptions = useMemo(() => {
    if (districtInfo) return districtInfo.hospitals;
    return DISTRICTS.flatMap((d) => d.hospitals).slice(0, 40);
  }, [districtInfo]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key as string]) return prev;
      const next = { ...prev };
      delete next[key as string];
      return next;
    });
  }

  async function sendOtp() {
    setOtpError(null);
    const phone = form.contactPhone.replace(/\s/g, "");
    if (!/^(?:\+?977)?[\s-]?9[678]\d{8}$/.test(phone)) {
      setOtpError(t.requestForm.errPhone);
      return;
    }
    setSendingOtp(true);
    try {
      const res = await fetch("/api/verify/phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: form.contactPhone }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; expiresAt?: string };
      if (!res.ok || !data.ok) {
        setOtpError(translateServerMessage(lang, data.error ?? t.requestForm.errGeneric));
        return;
      }
      setOtpSent(true);
    } catch {
      setOtpError(t.requestForm.errNetwork);
    } finally {
      setSendingOtp(false);
    }
  }

  async function verifyOtp() {
    setOtpError(null);
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setOtpError("Enter the 6-digit code.");
      return;
    }
    setVerifyingOtp(true);
    try {
      const res = await fetch("/api/verify/phone/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: form.contactPhone, code: otpCode }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setOtpError(translateServerMessage(lang, data.error ?? "Verification failed."));
        return;
      }
      setPhoneVerified(true);
      setVerifiedPhone(form.contactPhone.trim());
      setOtpSent(false);
      setOtpCode("");
    } catch {
      setOtpError(t.requestForm.errNetwork);
    } finally {
      setVerifyingOtp(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const nextErrors: Record<string, string> = {};
    if (!form.bloodGroup) nextErrors.bloodGroup = t.requestForm.errBloodGroup;
    if (!form.district) nextErrors.district = t.requestForm.errDistrict;
    if (form.hospitalName.trim().length < 2)
      nextErrors.hospitalName = t.requestForm.errHospital;
    if (!/^(?:\+?977)?[\s-]?9[678]\d{8}$/.test(form.contactPhone.replace(/\s/g, "")))
      nextErrors.contactPhone = t.requestForm.errPhone;
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          city: form.city || districtInfo?.cities[0] || form.district,
        }),
      });
      const data = (await response.json()) as {
        request?: { shortCode: string };
        error?: string;
        errors?: Record<string, string>;
      };

      if (!response.ok || !data.request) {
        setErrors(
          Object.fromEntries(
            Object.entries(data.errors ?? {}).map(([field, message]) => [
              field,
              translateServerMessage(lang, message),
            ]),
          ),
        );
        setFormError(
          translateServerMessage(lang, data.error ?? t.requestForm.errGeneric),
        );
        return;
      }

      router.push(`/r/${data.request.shortCode}?new=1`);
    } catch {
      setFormError(t.requestForm.errNetwork);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-5 lg:grid-cols-[1fr_320px]">
      {/* Kept off-screen rather than display:none so bots that skip hidden
          inputs still fill it in. Never focusable, never announced. */}
      <div
        aria-hidden="true"
        className="absolute left-[-9999px] top-auto h-px w-px overflow-hidden"
      >
        <label htmlFor="website">Website</label>
        <input
          id="website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={form.website}
          onChange={(event) => update("website", event.target.value)}
        />
      </div>

      <div className="space-y-5">
        {/* Blood group + urgency */}
        <section className="card p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-[0.1em] text-ink-soft">
              {t.requestForm.step1}
            </h2>
            <span className="text-[11px] font-medium text-ink-soft">
              {t.common.required}
            </span>
          </div>

          <div className="mt-4">
            <span className="label">{t.requestForm.bloodGroup}</span>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
              {BLOOD_GROUPS.map((group) => {
                const selected = form.bloodGroup === group;
                return (
                  <button
                    key={group}
                    type="button"
                    onClick={() => update("bloodGroup", group)}
                    aria-pressed={selected}
                    className={cn(
                      "flex h-14 items-center justify-center rounded-xl border text-[15px] font-extrabold transition",
                      selected
                        ? "border-blood bg-blood text-white shadow-[0_10px_20px_-14px_rgba(201,24,50,0.85)]"
                        : "border-line bg-white text-ink hover:border-blood/40 hover:bg-blood-soft",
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
              <span className="label">{t.requestForm.unitsLabel}</span>
              <div className="flex h-11 items-center rounded-xl border border-line bg-white">
                <button
                  type="button"
                  aria-label={t.requestForm.unitsDecrease}
                  onClick={() =>
                    update("unitsNeeded", Math.max(1, form.unitsNeeded - 1))
                  }
                  className="grid h-full w-11 place-items-center text-ink-soft hover:text-ink"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="tabular flex-1 text-center text-base font-bold text-ink">
                  {form.unitsNeeded}
                </span>
                <button
                  type="button"
                  aria-label={t.requestForm.unitsIncrease}
                  onClick={() =>
                    update("unitsNeeded", Math.min(10, form.unitsNeeded + 1))
                  }
                  className="grid h-full w-11 place-items-center text-ink-soft hover:text-ink"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div>
              <span className="label">{t.requestForm.urgencyLabel}</span>
              <div className="flex h-11 overflow-hidden rounded-xl border border-line bg-white p-1">
                {URGENCIES.map((urgency) => (
                  <button
                    key={urgency}
                    type="button"
                    onClick={() => update("urgency", urgency)}
                    title={urgencyInfo[urgency].hint}
                    className={cn(
                      "flex-1 rounded-lg text-[12px] font-bold transition",
                      form.urgency === urgency
                        ? urgency === "CRITICAL"
                          ? "bg-blood text-white"
                          : urgency === "URGENT"
                            ? "bg-amber-300 text-ink"
                            : "bg-ink text-white"
                        : "text-ink-soft hover:bg-paper hover:text-ink",
                    )}
                  >
                    {urgencyInfo[urgency].label}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-[11px] text-ink-soft">
                {urgencyInfo[form.urgency].hint}
              </p>
            </div>
          </div>
        </section>

        {/* Location */}
        <section className="card p-5 sm:p-6">
          <h2 className="text-sm font-bold uppercase tracking-[0.1em] text-ink-soft">
            {t.requestForm.step2}
          </h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="district">
                {t.requestForm.district}
              </label>
              <select
                id="district"
                value={form.district}
                onChange={(event) => {
                  const value = event.target.value;
                  update("district", value);
                  update("city", "");
                  const info = DISTRICTS.find((d) => d.name === value);
                  if (info) update("hospitalName", info.hospitals[0] ?? "");
                }}
                className="field"
              >
                <option value="">{t.requestForm.selectDistrict}</option>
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
              <label className="label" htmlFor="city">
                {t.requestForm.city}
              </label>
              <input
                id="city"
                list="city-options"
                value={form.city}
                onChange={(event) => update("city", event.target.value)}
                placeholder={districtInfo?.cities[0] ?? t.requestForm.cityPlaceholder}
                className="field"
              />
              <datalist id="city-options">
                {(districtInfo?.cities ?? []).map((city) => (
                  <option key={city} value={city} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="mt-4">
            <label className="label" htmlFor="hospital">
              {t.requestForm.hospital}
            </label>
            <input
              id="hospital"
              list="hospital-options"
              value={form.hospitalName}
              onChange={(event) => update("hospitalName", event.target.value)}
              placeholder={t.requestForm.hospitalPlaceholder}
              className="field"
              autoComplete="off"
            />
            <datalist id="hospital-options">
              {hospitalOptions.map((hospital) => (
                <option key={hospital} value={hospital} />
              ))}
            </datalist>
            {errors.hospitalName && <FieldError message={errors.hospitalName} />}
            {!errors.hospitalName && (
              <p className="mt-1.5 text-[11px] text-ink-soft">
                {t.requestForm.hospitalHint}
              </p>
            )}
          </div>
        </section>

        {/* Contact */}
        <section className="card p-5 sm:p-6">
          <h2 className="text-sm font-bold uppercase tracking-[0.1em] text-ink-soft">
            {t.requestForm.step3}
          </h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="phone">
                {t.requestForm.phone}
              </label>
              <div className="flex overflow-hidden rounded-xl border border-line bg-white focus-within:border-blood focus-within:ring-3 focus-within:ring-blood/15">
                <span className="flex items-center gap-1 border-r border-line bg-paper px-3 text-[13px] font-semibold text-ink-soft">
                  +977
                </span>
                <input
                  id="phone"
                  inputMode="numeric"
                  value={form.contactPhone}
                  onChange={(event) => {
                    const next = event.target.value;
                    update("contactPhone", next);
                    if (next.trim() !== verifiedPhone) {
                      setPhoneVerified(false);
                      setOtpSent(false);
                      setOtpCode("");
                      setOtpError(null);
                    }
                  }}
                  placeholder="98XXXXXXXX"
                  className="h-11 w-full border-0 px-3 text-[15px] text-ink outline-none placeholder:text-ink-soft"
                />
              </div>
              {errors.contactPhone && <FieldError message={errors.contactPhone} />}

              {/* Phone verification (optional, boosts trust) */}
              <div className="mt-2 space-y-2">
                {phoneVerified ? (
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-safe">
                    <Check className="h-3.5 w-3.5" /> Phone verified
                  </p>
                ) : otpSent ? (
                  <div className="flex items-center gap-2">
                    <input
                      inputMode="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="6-digit code"
                      className="h-9 w-28 rounded-lg border border-line bg-white px-2 text-[13px] outline-none focus:border-blood"
                    />
                    <button
                      type="button"
                      onClick={verifyOtp}
                      disabled={verifyingOtp}
                      className="h-9 rounded-lg bg-blood px-3 text-[12px] font-semibold text-white disabled:opacity-60"
                    >
                      {verifyingOtp ? "Verifying…" : "Verify"}
                    </button>
                    <button
                      type="button"
                      onClick={sendOtp}
                      disabled={sendingOtp}
                      className="text-[11px] font-semibold text-ink-soft underline"
                    >
                      Resend
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={sendOtp}
                    disabled={sendingOtp}
                    className="text-[11px] font-semibold text-blood underline disabled:opacity-60"
                  >
                    {sendingOtp ? "Sending…" : "Verify this phone (optional)"}
                  </button>
                )}
                {otpError && (
                  <p className="text-[11px] font-medium text-blood">{otpError}</p>
                )}
              </div>
            </div>

            <div>
              <label className="label" htmlFor="patient">
                {t.requestForm.patient}{" "}
                <span className="font-normal normal-case">{t.common.optional}</span>
              </label>
              <input
                id="patient"
                value={form.patientName}
                onChange={(event) => update("patientName", event.target.value)}
                placeholder={t.requestForm.patientPlaceholder}
                className="field h-11"
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="label" htmlFor="notes">
              {t.requestForm.notes}{" "}
              <span className="font-normal normal-case">{t.common.optional}</span>
            </label>
            <textarea
              id="notes"
              value={form.notes}
              onChange={(event) => update("notes", event.target.value.slice(0, 300))}
              rows={3}
              placeholder={t.requestForm.notesPlaceholder}
              className="field resize-none"
            />
            <p className="mt-1 text-right text-[11px] text-ink-soft">
              {form.notes.length}/300
            </p>
          </div>
        </section>
      </div>

      {/* Summary */}
      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <div className="card overflow-hidden">
          <div className="border-b border-line bg-paper px-5 py-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
              {t.requestForm.preview}
            </p>
          </div>
          <div className="p-5">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-14 place-items-center rounded-xl bg-blood-soft text-lg font-extrabold text-blood">
                {form.bloodGroup || "—"}
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-blood">
                  {urgencyInfo[form.urgency].label} · {form.unitsNeeded}{" "}
                  {form.unitsNeeded > 1 ? t.common.units : t.common.unit}
                </p>
                <p className="text-sm font-bold leading-tight text-ink">
                  {form.hospitalName || t.requestForm.previewHospital}
                </p>
              </div>
            </div>
            <p className="mt-2 text-[12px] text-ink-soft">
              {form.city || districtInfo?.cities[0] || t.requestForm.previewCity},{" "}
              {form.district || t.requestForm.previewDistrict}
            </p>

            <div className="mt-4 rounded-lg border border-line/70 bg-paper px-3 py-2.5 text-[11px] leading-relaxed text-ink-soft">
              <p className="flex items-center gap-1.5 font-semibold text-ink">
                <ShieldCheck className="h-3.5 w-3.5 text-safe" />
                {t.requestForm.privacyTitle}
              </p>
              <p className="mt-1">
                {t.requestForm.privacyBody}
              </p>
            </div>

            {formError && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-blood/25 bg-blush px-3 py-2 text-[12px] font-medium text-blood-dark">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {formError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn btn-blood mt-4 min-h-12 w-full text-[14px] disabled:opacity-70"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              {submitting ? t.requestForm.submitting : t.requestForm.submit}
            </button>
            <p className="mt-2 flex items-center justify-center gap-1 text-center text-[11px] text-ink-soft">
              <Lock className="h-3 w-3" /> {t.requestForm.noAccount}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-safe/25 bg-safe-soft p-4">
          <p className="flex items-center gap-2 text-[12px] font-bold text-safe">
            <MessageCircle className="h-4 w-4" /> {t.requestForm.whatsappTitle}
          </p>
          <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">
            {t.requestForm.whatsappBody}
          </p>
          <Link
            href="/whatsapp"
            className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-safe underline"
          >
            {t.requestForm.whatsappLink}
          </Link>
        </div>
      </aside>
    </form>
  );
}

function FieldError({ message }: { message: string }) {
  return (
    <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-blood">
      <AlertCircle className="h-3 w-3" />
      {message}
    </p>
  );
}
