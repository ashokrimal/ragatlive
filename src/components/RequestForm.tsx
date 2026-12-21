"use client";

import { useEffect, useMemo, useState } from "react";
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
import { getActiveCountryPack } from "@/data/countries";

const COUNTRY = getActiveCountryPack();
const DISTRICTS = COUNTRY.districts;
import { DistrictPicker } from "@/components/DistrictPicker";
import { CityPicker } from "@/components/CityPicker";
import { HospitalPicker } from "@/components/HospitalPicker";
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  URGENCIES,
  type BloodComponent,
  type BloodGroup,
  type Urgency,
} from "@/shared/types";
import { cn, isValidPhoneInput } from "@/shared/utils";
import { bloodComponentLabel, fill, translateServerMessage } from "@/shared/i18n";
import {
  DRAFT_KEYS,
  clearFormDraft,
  loadFormDraft,
  pickDraftFields,
  saveFormDraft,
} from "@/features/forms/draft";
import { useLang } from "./LanguageProvider";
import {
  enqueueOfflineRequest,
  flushOfflineRequestQueue,
  loadOfflineQueue,
  OFFLINE_QUEUE_EVENT,
  removeOfflineRequestsByPayload,
} from "@/shared/offline-board";
import { VoiceButton } from "./VoiceButton";
import {
  changedVoiceFields,
  fillRequestFieldsFromSpeech,
  type VoiceFieldKey,
} from "@/features/voice/voice-fields";
import {
  posterStatusPath,
  savePosterToken,
} from "@/features/requests/poster-access";

interface FormState {
  bloodGroup: BloodGroup | "";
  component: BloodComponent;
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

export function RequestForm({
  initialDistrict,
}: { initialDistrict?: string } = {}) {
  const router = useRouter();
  const { lang, t } = useLang();
  const preset = DISTRICTS.find((d) => d.name === initialDistrict);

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
    component: "WHOLE_BLOOD",
    unitsNeeded: 1,
    urgency: "NORMAL",
    district: preset?.name ?? "",
    city: preset?.cities[0] ?? "",
    hospitalName: preset?.hospitals[0] ?? "",
    contactPhone: "",
    patientName: "",
    notes: "",
    website: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [voicePending, setVoicePending] = useState<VoiceFieldKey[]>([]);
  const [voiceConfirmed, setVoiceConfirmed] = useState(false);
  const [voiceEmpty, setVoiceEmpty] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const [retryAvailable, setRetryAvailable] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
  const [queuedOffline, setQueuedOffline] = useState(false);

  // Any edit invalidates the idempotency key so a changed request is not
  // mistaken for a retry of the previous one.
  useEffect(() => {
    setIdempotencyKey(null);
  }, [form]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = loadFormDraft<Record<string, unknown>>(
      window.localStorage,
      DRAFT_KEYS.request,
    );
    if (saved) {
      const clean = pickDraftFields<Partial<FormState>>(saved.data, [
        "bloodGroup",
        "component",
        "unitsNeeded",
        "urgency",
        "district",
        "city",
        "hospitalName",
        "contactPhone",
        "patientName",
        "notes",
      ]);
      setForm((prev) => ({
        ...prev,
        bloodGroup: BLOOD_GROUPS.includes(clean.bloodGroup as BloodGroup)
          ? (clean.bloodGroup as BloodGroup)
          : prev.bloodGroup,
        component: BLOOD_COMPONENTS.includes(clean.component as BloodComponent)
          ? (clean.component as BloodComponent)
          : prev.component,
        unitsNeeded:
          typeof clean.unitsNeeded === "number"
            ? Math.min(10, Math.max(1, Math.round(clean.unitsNeeded)))
            : prev.unitsNeeded,
        urgency: URGENCIES.includes(clean.urgency as Urgency)
          ? (clean.urgency as Urgency)
          : prev.urgency,
        district:
          typeof clean.district === "string" &&
          DISTRICTS.some((d) => d.name === clean.district)
            ? clean.district
            : prev.district,
        city: typeof clean.city === "string" ? clean.city : prev.city,
        hospitalName:
          typeof clean.hospitalName === "string"
            ? clean.hospitalName
            : prev.hospitalName,
        contactPhone:
          typeof clean.contactPhone === "string"
            ? clean.contactPhone
            : prev.contactPhone,
        patientName:
          typeof clean.patientName === "string"
            ? clean.patientName
            : prev.patientName,
        notes: typeof clean.notes === "string" ? clean.notes : prev.notes,
        website: "",
      }));
      setDraftRestored(true);
    }
    setDraftReady(true);
  }, []);

  useEffect(() => {
    if (!draftReady || typeof window === "undefined") return;
    const timer = setTimeout(() => {
      const hasContent = Boolean(
        form.bloodGroup ||
          form.contactPhone.trim() ||
          form.patientName.trim() ||
          form.notes.trim() ||
          form.district !== (preset?.name ?? "") ||
          form.city !== (preset?.cities[0] ?? "") ||
          form.hospitalName !== (preset?.hospitals[0] ?? ""),
      );
      if (hasContent) {
        const { website: _website, ...safe } = form;
        saveFormDraft(window.localStorage, DRAFT_KEYS.request, safe);
        setDraftSaved(true);
      } else {
        clearFormDraft(window.localStorage, DRAFT_KEYS.request);
        setDraftSaved(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [draftReady, form, preset]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const updateQueued = () => setQueuedOffline(loadOfflineQueue().length > 0);
    updateQueued();
    window.addEventListener(OFFLINE_QUEUE_EVENT, updateQueued);
    return () => window.removeEventListener(OFFLINE_QUEUE_EVENT, updateQueued);
  }, []);

  function discardDraft() {
    if (typeof window !== "undefined") {
      clearFormDraft(window.localStorage, DRAFT_KEYS.request);
    }
    setForm({
      bloodGroup: "",
      component: "WHOLE_BLOOD",
      unitsNeeded: 1,
      urgency: "NORMAL",
      district: preset?.name ?? "",
      city: preset?.cities[0] ?? "",
      hospitalName: preset?.hospitals[0] ?? "",
      contactPhone: "",
      patientName: "",
      notes: "",
      website: "",
    });
    setErrors({});
    setFormError(null);
    setVoicePending([]);
    setVoiceConfirmed(false);
    setVoiceEmpty(false);
    setDraftRestored(false);
    setDraftSaved(false);
    setRetryAvailable(false);
  }

  const districtInfo = useMemo(
    () => DISTRICTS.find((d) => d.name === form.district),
    [form.district],
  );

  const hospitalOptions = useMemo(() => {
    if (districtInfo) return districtInfo.hospitals;
    return DISTRICTS.flatMap((d) => d.hospitals);
  }, [districtInfo]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (voicePending.length > 0) setVoicePending([]);
    if (voiceConfirmed) setVoiceConfirmed(false);
    if (voiceEmpty) setVoiceEmpty(false);
    setErrors((prev) => {
      if (!prev[key as string]) return prev;
      const next = { ...prev };
      delete next[key as string];
      return next;
    });
  }

  function updateVoiceFields(transcript: string) {
    const next = fillRequestFieldsFromSpeech(form, transcript);
    const changed = changedVoiceFields(form, next);
    setForm((prev) => ({ ...prev, ...next }));
    setVoicePending(changed);
    setVoiceConfirmed(false);
    setVoiceEmpty(changed.length === 0);
    setFormError(null);
  }

  function confirmVoiceFields() {
    setVoicePending([]);
    setVoiceConfirmed(true);
    setVoiceEmpty(false);
    setFormError(null);
  }

  function editVoiceFields() {
    setVoicePending([]);
    setVoiceConfirmed(false);
    setVoiceEmpty(false);
    setFormError(null);
  }

  function voiceSummaryValue(key: VoiceFieldKey): string {
    switch (key) {
      case "bloodGroup":
        return form.bloodGroup || "—";
      case "component":
        return bloodComponentLabel(t, form.component);
      case "unitsNeeded":
        return `${form.unitsNeeded} ${
          form.unitsNeeded > 1 ? t.common.units : t.common.unit
        }`;
      case "urgency":
        return urgencyInfo[form.urgency].label;
      case "district":
        return form.district || "—";
      case "city":
        return form.city || "—";
      case "hospitalName":
        return form.hospitalName || "—";
      case "contactPhone":
        return form.contactPhone || "—";
      case "patientName":
        return form.patientName || "—";
    }
  }

  function voiceSummaryLabel(key: VoiceFieldKey): string {
    switch (key) {
      case "bloodGroup":
        return t.requestForm.bloodGroup;
      case "component":
        return t.requestForm.componentLabel;
      case "unitsNeeded":
        return t.requestForm.unitsLabel;
      case "urgency":
        return t.requestForm.urgencyLabel;
      case "district":
        return t.requestForm.district;
      case "city":
        return t.requestForm.city;
      case "hospitalName":
        return t.requestForm.hospital;
      case "contactPhone":
        return t.requestForm.phone;
      case "patientName":
        return t.requestForm.patient;
    }
  }

  async function sendRequest() {
    setSubmitting(true);
    setFormError(null);
    setRetryAvailable(false);
    const key =
      idempotencyKey ??
      (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
    if (!idempotencyKey) setIdempotencyKey(key);
    const payload = {
      ...form,
      city: form.city || districtInfo?.cities[0] || form.district,
      idempotencyKey: key,
    };
    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as {
        request?: { shortCode: string };
        closeToken?: string;
        error?: string;
        errors?: Record<string, string>;
        retryAfterSeconds?: number;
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
        if (typeof data.retryAfterSeconds === "number" && data.retryAfterSeconds > 0) {
          setFormError(
            fill(t.requestForm.errRateLimit, {
              n: Math.ceil(data.retryAfterSeconds),
            }),
          );
          setRetryAvailable(true);
          return;
        }
        setFormError(
          translateServerMessage(lang, data.error ?? t.requestForm.errGeneric),
        );
        return;
      }

      setVoiceConfirmed(false);
      setIdempotencyKey(null);
      removeOfflineRequestsByPayload(payload);
      setQueuedOffline(false);
      if (typeof window !== "undefined") {
        clearFormDraft(window.localStorage, DRAFT_KEYS.request);
      }
      setDraftRestored(false);
      setDraftSaved(false);
      const token = data.closeToken?.trim() ?? "";
      if (token && typeof window !== "undefined") {
        savePosterToken(window.sessionStorage, data.request.shortCode, token);
      }
      router.push(posterStatusPath(data.request.shortCode, token, true));
    } catch {
      if (typeof window !== "undefined") {
        enqueueOfflineRequest(payload);
        setQueuedOffline(true);
      }
      setFormError(t.requestForm.errNetwork);
      setRetryAvailable(true);
    } finally {
      setSubmitting(false);
    }
  }

  async function retryQueuedRequest() {
    setSubmitting(true);
    setFormError(null);
    setRetryAvailable(false);
    try {
      const result = await flushOfflineRequestQueue();
      const delivered = result.sent[result.sent.length - 1];
      if (delivered) {
        const token = delivered.closeToken?.trim() ?? "";
        if (typeof window !== "undefined") {
          clearFormDraft(window.localStorage, DRAFT_KEYS.request);
          if (token) {
            savePosterToken(window.sessionStorage, delivered.shortCode, token);
          }
        }
        setDraftRestored(false);
        setDraftSaved(false);
        setQueuedOffline(loadOfflineQueue().length > 0);
        router.push(posterStatusPath(delivered.shortCode, token, true));
        return;
      }
      const rejected = result.rejected[0];
      if (rejected) {
        setFormError(
          translateServerMessage(lang, rejected.error ?? t.requestForm.errGeneric),
        );
        setQueuedOffline(loadOfflineQueue().length > 0);
        return;
      }
      setQueuedOffline(loadOfflineQueue().length > 0);
      setFormError(t.requestForm.errNetwork);
      setRetryAvailable(true);
    } finally {
      setSubmitting(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (voicePending.length > 0) {
      setFormError(t.requestForm.voiceConfirmFirst);
      return;
    }
    setFormError(null);

    const nextErrors: Record<string, string> = {};
    if (!form.bloodGroup) nextErrors.bloodGroup = t.requestForm.errBloodGroup;
    if (!form.district) nextErrors.district = t.requestForm.errDistrict;
    if (form.hospitalName.trim().length < 2)
      nextErrors.hospitalName = t.requestForm.errHospital;
    if (!isValidPhoneInput(form.contactPhone))
      nextErrors.contactPhone = t.requestForm.errPhone;
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    await sendRequest();
  }

  return (
    <form onSubmit={submit} className="grid gap-5 [&>*]:min-w-0 lg:grid-cols-[1fr_320px]">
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
        <section className="card p-5 sm:p-6">
          <h2 className="text-sm font-bold uppercase tracking-[0.1em] text-ink-soft">
            {t.requestForm.voiceTitle}
          </h2>
          <p className="mt-2 text-[12px] leading-relaxed text-ink-soft">
            {t.requestForm.voiceHelp}
          </p>
          <VoiceButton className="mt-3" onTranscript={updateVoiceFields} />
          {voicePending.length > 0 && (
            <div
              role="status"
              aria-live="polite"
              className="mt-4 rounded-xl border border-amber-300/70 bg-amber-50 p-4"
            >
              <h3 className="text-[13px] font-bold text-ink">
                {t.requestForm.voiceConfirmTitle}
              </h3>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                {t.requestForm.voiceConfirmBody}
              </p>
              <dl className="mt-3 grid gap-1.5 text-[12px]">
                {voicePending.map((key) => (
                  <div
                    key={key}
                    className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 border-b border-line/60 pb-1 last:border-0"
                  >
                    <dt className="font-semibold text-ink-soft">
                      {voiceSummaryLabel(key)}
                    </dt>
                    <dd className="font-bold text-ink">
                      {voiceSummaryValue(key)}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={confirmVoiceFields}
                  className="btn btn-blood min-h-11 px-4 text-[13px]"
                >
                  <Check className="h-4 w-4" aria-hidden />
                  {t.requestForm.voiceConfirmButton}
                </button>
                <button
                  type="button"
                  onClick={editVoiceFields}
                  className="btn btn-outline min-h-11 px-4 text-[13px]"
                >
                  {t.requestForm.voiceEditButton}
                </button>
              </div>
            </div>
          )}
          {voiceConfirmed && (
            <p
              role="status"
              aria-live="polite"
              className="mt-3 text-[12px] font-semibold text-safe"
            >
              {t.requestForm.voiceConfirmed}
            </p>
          )}
          {voiceEmpty && (
            <p
              role="status"
              aria-live="polite"
              className="mt-3 text-[12px] font-semibold text-blood"
            >
              {t.requestForm.voiceNoChange}
            </p>
          )}
        </section>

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
                        : "border-line-strong bg-white text-ink hover:border-blood/40 hover:bg-blood-soft",
                    )}
                  >
                    {group}
                  </button>
                );
              })}
            </div>
            {errors.bloodGroup && <FieldError message={errors.bloodGroup} />}
          </div>

          <div className="mt-5">
            <span className="label">{t.requestForm.componentLabel}</span>
            <div className="flex h-11 overflow-hidden rounded-xl border border-line-strong bg-white p-1 sm:max-w-md">
              {BLOOD_COMPONENTS.map((component) => (
                <button
                  key={component}
                  type="button"
                  onClick={() => update("component", component)}
                  aria-pressed={form.component === component}
                  className={cn(
                    "flex-1 min-h-9 rounded-lg px-2 text-[12px] font-bold transition",
                    form.component === component
                      ? "bg-ink text-white"
                      : "text-ink-soft hover:bg-paper hover:text-ink",
                  )}
                >
                  {bloodComponentLabel(t, component)}
                </button>
              ))}
            </div>
            {errors.component && <FieldError message={errors.component} />}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <span className="label">{t.requestForm.unitsLabel}</span>
              <div className="flex h-11 items-center rounded-xl border border-line-strong bg-white">
                <button
                  type="button"
                  aria-label={t.requestForm.unitsDecrease}
                  onClick={() =>
                    update("unitsNeeded", Math.max(1, form.unitsNeeded - 1))
                  }
                  title={t.requestForm.unitsDecrease}
                  className="grid h-11 w-11 place-items-center text-ink-soft hover:text-ink"
                >
                  <Minus className="h-4 w-4" aria-hidden />
                  <span className="sr-only">{t.requestForm.unitsDecrease}</span>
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
                  title={t.requestForm.unitsIncrease}
                  className="grid h-11 w-11 place-items-center text-ink-soft hover:text-ink"
                >
                  <Plus className="h-4 w-4" aria-hidden />
                  <span className="sr-only">{t.requestForm.unitsIncrease}</span>
                </button>
              </div>
            </div>

            <div>
              <span className="label">{t.requestForm.urgencyLabel}</span>
              <div className="flex h-11 overflow-hidden rounded-xl border border-line-strong bg-white p-1">
                {URGENCIES.map((urgency) => (
                  <button
                    key={urgency}
                    type="button"
                    onClick={() => update("urgency", urgency)}
                    title={urgencyInfo[urgency].hint}
                    className={cn(
                      "flex-1 min-h-11 rounded-lg text-[12px] font-bold transition",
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
                {t.requestForm.district}{" "}
                <span className="font-normal normal-case">{t.common.required}</span>
              </label>
              <DistrictPicker
                value={form.district}
                onChange={(value) => {
                  update("district", value);
                  update("city", "");
                  const info = DISTRICTS.find((d) => d.name === value);
                  if (info) update("hospitalName", info.hospitals[0] ?? "");
                }}
                placeholder={t.requestForm.selectDistrict}
              />
              {errors.district && <FieldError message={errors.district} />}
            </div>

            <div>
              <label className="label" htmlFor="city">
                {t.requestForm.city}
              </label>
              <CityPicker
                district={form.district}
                value={form.city}
                onChange={(value) => update("city", value)}
                placeholder={districtInfo?.cities[0] ?? t.requestForm.cityPlaceholder}
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="label" htmlFor="hospital">
              {t.requestForm.hospital}{" "}
              <span className="font-normal normal-case">{t.common.required}</span>
            </label>
            <HospitalPicker
              id="hospital"
              hospitals={hospitalOptions}
              value={form.hospitalName}
              onChange={(value) => update("hospitalName", value)}
              placeholder={t.requestForm.hospitalPlaceholder}
              noMatchesLabel={t.requestForm.hospitalNoMatches}
            />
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
                {t.requestForm.phone}{" "}
                <span className="font-normal normal-case">{t.common.required}</span>
              </label>
              <div className="flex overflow-hidden rounded-xl border border-line-strong bg-white focus-within:border-blood focus-within:ring-3 focus-within:ring-blood/15">
                <span className="flex items-center gap-1 border-r border-line bg-paper px-3 text-[13px] font-semibold text-ink-soft">
                  +{COUNTRY.phone.callingCode}
                </span>
                <input
                  id="phone"
                  inputMode="numeric"
                  value={form.contactPhone}
                  onChange={(event) =>
                    update("contactPhone", event.target.value)
                  }
                  placeholder="98XXXXXXXX"
                  className="h-11 w-full border-0 px-3 text-[15px] text-ink focus:outline-none placeholder:text-ink-soft focus:border-blood focus:ring-3 focus:ring-blood/15"
                />
              </div>
              {errors.contactPhone && <FieldError message={errors.contactPhone} />}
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
              <p className="mt-1 text-[11px] text-ink-soft">
                {t.requestForm.patientHint}
              </p>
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
            <p className="mt-2 text-[11px] text-ink-soft">
              {t.requestForm.patientHint}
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

            {draftRestored && (
              <div
                role="status"
                className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink-soft"
              >
                <span>{t.common.draftRestored}</span>
                <button
                  type="button"
                  onClick={discardDraft}
                  className="min-h-9 font-semibold text-blood underline"
                >
                  {t.common.draftDiscard}
                </button>
              </div>
            )}
            {draftSaved && !draftRestored && (
              <p role="status" className="mt-2 text-[11px] text-ink-soft">
                {t.common.draftSaved}
              </p>
            )}
            {queuedOffline && (
              <p role="status" className="mt-2 text-[11px] text-ink-soft">
                {t.common.savedOffline}
              </p>
            )}

            {formError && (
              <div role="alert" className="mt-3 flex items-start gap-2 rounded-lg border border-blood/25 bg-blush px-3 py-2 text-[12px] font-medium text-blood-dark">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <div>
                  <p>{formError}</p>
                  {retryAvailable && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        void (queuedOffline ? retryQueuedRequest() : sendRequest())
                      }
                      className="mt-1.5 inline-flex min-h-9 items-center font-semibold text-blood underline disabled:opacity-60"
                    >
                      {t.common.tryAgain}
                    </button>
                  )}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || voicePending.length > 0}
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
            href="/bots"
                                className="mt-2 inline-flex min-h-11 items-center gap-1 text-[12px] font-semibold text-safe underline"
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
