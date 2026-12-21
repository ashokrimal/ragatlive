"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BellRing,
  Check,
  Droplet,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Volume2,
} from "lucide-react";
import { getActiveCountryPack } from "@/data/countries";

const COUNTRY = getActiveCountryPack();
const DISTRICTS = COUNTRY.districts;
import { DistrictPicker } from "@/components/DistrictPicker";
import { CityPicker } from "@/components/CityPicker";
import {
  BLOOD_GROUPS,
  type AlertChannel,
  type BloodGroup,
} from "@/shared/types";
import { cn, isValidPhoneInput } from "@/shared/utils";
import { fill, translateServerMessage } from "@/shared/i18n";
import { useLang } from "./LanguageProvider";
import { useToast } from "./Toast";
import { VoiceButton } from "./VoiceButton";
import { fillDonorFieldsFromSpeech } from "@/features/voice/donor-fields";
import { speakText } from "@/features/voice/speech";
import {
  DRAFT_KEYS,
  clearFormDraft,
  loadFormDraft,
  pickDraftFields,
  saveFormDraft,
} from "@/features/forms/draft";

interface DonorResult {
  donorCode: string | null;
  name: string;
  bloodGroup: BloodGroup;
  city: string;
  district: string;
  isAvailable: boolean;
  emailOptIn: boolean;
  whatsappOptIn: boolean;
  smsOptIn: boolean;
  predictiveOptIn?: boolean;
  emailMasked: string | null;
  eligibleNow: boolean;
}

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function DonorForm({
  emailDelivery = "off",
  smsConfigured = false,
  voiceConfigured = false,
  initialDistrict,
}: {
  emailDelivery?: "off" | "test" | "live";
  smsConfigured?: boolean;
  voiceConfigured?: boolean;
  initialDistrict?: string;
} = {}) {
  const preset = DISTRICTS.find((d) => d.name === initialDistrict);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [bloodGroup, setBloodGroup] = useState<BloodGroup | "">("");
  const [district, setDistrict] = useState(preset?.name ?? "");
  const [city, setCity] = useState(preset?.cities[0] ?? "");
  const [alertChannel, setAlertChannel] = useState<AlertChannel>("WHATSAPP");
  const [email, setEmail] = useState("");
  const [emailConsent, setEmailConsent] = useState(true);
  const [smsOptIn, setSmsOptIn] = useState(false);
  const [voiceOptIn, setVoiceOptIn] = useState(false);
  const [predictiveOptIn, setPredictiveOptIn] = useState(false);
  const [donatedRecently, setDonatedRecently] = useState(false);
  const [publicListed, setPublicListed] = useState(false);
  const [eligibilityConfirmed, setEligibilityConfirmed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const [retryAvailable, setRetryAvailable] = useState(false);
  const [result, setResult] = useState<DonorResult | null>(null);
  const [available, setAvailable] = useState(true);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [verifiedPhone, setVerifiedPhone] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpError, setOtpError] = useState<string | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [channelVerify, setChannelVerify] = useState<{
    channel: "telegram" | "whatsapp";
    token: string;
    url: string;
  } | null>(null);
  const [startingVerify, setStartingVerify] = useState<
    "telegram" | "whatsapp" | null
  >(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpCode, setEmailOtpCode] = useState("");
  const [emailOtpError, setEmailOtpError] = useState<string | null>(null);
  const [sendingEmailOtp, setSendingEmailOtp] = useState(false);
  const [verifyingEmailOtp, setVerifyingEmailOtp] = useState(false);
  const [speechStatus, setSpeechStatus] = useState("");
  const { lang, t } = useLang();
  const { showToast } = useToast();

  const districtInfo = DISTRICTS.find((d) => d.name === district);
  const wantsEmail = alertChannel === "EMAIL" || alertChannel === "BOTH";
  const canList = phoneVerified || emailVerified;
  const presetName = preset?.name ?? "";
  const presetCity = preset?.cities[0] ?? "";

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = loadFormDraft<Record<string, unknown>>(
      window.localStorage,
      DRAFT_KEYS.donor,
    );
    if (saved) {
      const clean = pickDraftFields<Record<string, string | boolean>>(
        saved.data,
        [
          "name",
          "phone",
          "bloodGroup",
          "district",
          "city",
          "alertChannel",
          "email",
          "emailConsent",
          "smsOptIn",
          "voiceOptIn",
          "predictiveOptIn",
          "donatedRecently",
          "publicListed",
        ],
      );
      if (typeof clean.name === "string") setName(clean.name);
      if (typeof clean.phone === "string") setPhone(clean.phone);
      if (BLOOD_GROUPS.includes(clean.bloodGroup as BloodGroup)) {
        setBloodGroup(clean.bloodGroup as BloodGroup);
      }
      if (
        typeof clean.district === "string" &&
        DISTRICTS.some((d) => d.name === clean.district)
      ) {
        setDistrict(clean.district);
      }
      if (typeof clean.city === "string") setCity(clean.city);
      if (
        clean.alertChannel === "WHATSAPP" ||
        clean.alertChannel === "EMAIL" ||
        clean.alertChannel === "BOTH"
      ) {
        setAlertChannel(clean.alertChannel);
      }
      if (typeof clean.email === "string") setEmail(clean.email);
      if (typeof clean.emailConsent === "boolean") {
        setEmailConsent(clean.emailConsent);
      }
      if (smsConfigured && typeof clean.smsOptIn === "boolean") {
        setSmsOptIn(clean.smsOptIn);
      }
      if (voiceConfigured && typeof clean.voiceOptIn === "boolean") {
        setVoiceOptIn(clean.voiceOptIn);
      }
      if (typeof clean.predictiveOptIn === "boolean") {
        setPredictiveOptIn(clean.predictiveOptIn);
      }
      if (typeof clean.donatedRecently === "boolean") {
        setDonatedRecently(clean.donatedRecently);
      }
      if (typeof clean.publicListed === "boolean") {
        setPublicListed(clean.publicListed);
      }
      setDraftRestored(true);
    }
    setDraftReady(true);
  }, [smsConfigured, voiceConfigured]);

  useEffect(() => {
    if (!draftReady || typeof window === "undefined") return;
    const timer = setTimeout(() => {
      const hasContent = Boolean(
        name.trim() ||
          phone.trim() ||
          bloodGroup ||
          email.trim() ||
          alertChannel !== "WHATSAPP" ||
          smsOptIn ||
          voiceOptIn ||
          predictiveOptIn ||
          donatedRecently ||
          publicListed ||
          district !== presetName ||
          city !== presetCity,
      );
      if (hasContent) {
        saveFormDraft(window.localStorage, DRAFT_KEYS.donor, {
          name,
          phone,
          bloodGroup,
          district,
          city,
          alertChannel,
          email,
          emailConsent,
          smsOptIn,
          voiceOptIn,
          predictiveOptIn,
          donatedRecently,
          publicListed,
        });
        setDraftSaved(true);
      } else {
        clearFormDraft(window.localStorage, DRAFT_KEYS.donor);
        setDraftSaved(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [
    alertChannel,
    bloodGroup,
    city,
    donatedRecently,
    draftReady,
    district,
    email,
    emailConsent,
    name,
    phone,
    predictiveOptIn,
    presetCity,
    presetName,
    publicListed,
    smsOptIn,
    voiceOptIn,
  ]);

  function discardDraft() {
    if (typeof window !== "undefined") {
      clearFormDraft(window.localStorage, DRAFT_KEYS.donor);
    }
    setName("");
    setPhone("");
    setBloodGroup("");
    setDistrict(presetName);
    setCity(presetCity);
    setAlertChannel("WHATSAPP");
    setEmail("");
    setEmailConsent(true);
    setSmsOptIn(false);
    setVoiceOptIn(false);
    setPredictiveOptIn(false);
    setDonatedRecently(false);
    setPublicListed(false);
    setErrors({});
    setFormError(null);
    setDraftRestored(false);
    setDraftSaved(false);
    setRetryAvailable(false);
  }

  async function sendOtp() {
    setOtpError(null);
    const normalized = phone.replace(/\s/g, "");
    if (!isValidPhoneInput(normalized)) {
      setOtpError(t.donorForm.errPhone);
      return;
    }
    setSendingOtp(true);
    try {
      const res = await fetch("/api/verify/phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setOtpError(translateServerMessage(lang, data.error ?? t.donorForm.errGeneric));
        return;
      }
      setOtpSent(true);
    } catch {
      setOtpError(t.donorForm.errNetwork);
    } finally {
      setSendingOtp(false);
    }
  }

  async function verifyOtp() {
    setOtpError(null);
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setOtpError(t.common.otpCodeError);
      return;
    }
    setVerifyingOtp(true);
    try {
      const res = await fetch("/api/verify/phone/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code: otpCode }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setOtpError(
          translateServerMessage(lang, data.error ?? t.common.verificationFailed),
        );
        return;
      }
      setPhoneVerified(true);
      setVerifiedPhone(phone.trim());
      setOtpSent(false);
      setOtpCode("");
    } catch {
      setOtpError(t.donorForm.errNetwork);
    } finally {
      setVerifyingOtp(false);
    }
  }

  // The bot confirms the number in Telegram or WhatsApp; the form only reads
  // the result. Both channels use the same start/status shape.
  useEffect(() => {
    if (!channelVerify) return;
    const { channel, token } = channelVerify;
    let stopped = false;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/verify/${channel}/status?token=${encodeURIComponent(token)}`,
          { cache: "no-store" },
        );
        const data = (await res.json()) as {
          verified?: boolean;
          expired?: boolean;
        };
        if (stopped) return;
        if (data.verified) {
          setPhoneVerified(true);
          setVerifiedPhone(phone.trim());
          setChannelVerify(null);
          setOtpSent(false);
          setOtpCode("");
        } else if (data.expired) {
          setChannelVerify(null);
          setVerifyError(
            channel === "whatsapp"
              ? t.donorForm.whatsappExpired
              : t.donorForm.telegramExpired,
          );
        }
      } catch {
        // A dropped poll is retried on the next tick.
      }
    }, 3000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [
    channelVerify,
    phone,
    t.donorForm.telegramExpired,
    t.donorForm.whatsappExpired,
  ]);

  async function startChannelVerify(channel: "telegram" | "whatsapp") {
    setVerifyError(null);
    const normalized = phone.replace(/\s/g, "");
    if (!isValidPhoneInput(normalized)) {
      setVerifyError(t.donorForm.errPhone);
      return;
    }
    setStartingVerify(channel);
    try {
      const res = await fetch(`/api/verify/${channel}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        url?: string;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.url || !data.token) {
        setVerifyError(
          translateServerMessage(lang, data.error ?? t.donorForm.errGeneric),
        );
        return;
      }
      setChannelVerify({ channel, token: data.token, url: data.url });
      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch {
      setVerifyError(t.donorForm.errNetwork);
    } finally {
      setStartingVerify(null);
    }
  }

  async function sendEmailOtp() {
    setEmailOtpError(null);
    if (!SIMPLE_EMAIL_RE.test(email.trim())) {
      setEmailOtpError(t.donorForm.errEmail);
      return;
    }
    setSendingEmailOtp(true);
    try {
      const res = await fetch("/api/verify/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setEmailOtpError(
          translateServerMessage(lang, data.error ?? t.donorForm.errGeneric),
        );
        return;
      }
      setEmailOtpSent(true);
    } catch {
      setEmailOtpError(t.donorForm.errNetwork);
    } finally {
      setSendingEmailOtp(false);
    }
  }

  async function verifyEmailCode() {
    setEmailOtpError(null);
    if (!/^\d{6}$/.test(emailOtpCode.trim())) {
      setEmailOtpError(t.donorForm.errEmailCode);
      return;
    }
    setVerifyingEmailOtp(true);
    try {
      const res = await fetch("/api/verify/email/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: emailOtpCode }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setEmailOtpError(
          translateServerMessage(lang, data.error ?? t.donorForm.errGeneric),
        );
        return;
      }
      setEmailVerified(true);
      setVerifiedEmail(email.trim());
      setEmailOtpSent(false);
      setEmailOtpCode("");
    } catch {
      setEmailOtpError(t.donorForm.errNetwork);
    } finally {
      setVerifyingEmailOtp(false);
    }
  }

  async function sendDonor() {
    setSubmitting(true);
    setFormError(null);
    setRetryAvailable(false);
    try {
      const effectiveChannel: AlertChannel =
        wantsEmail && emailConsent ? alertChannel : "WHATSAPP";
      const res = await fetch("/api/donors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          contactPhone: phone,
          bloodGroup,
          district,
          city: city || districtInfo?.cities[0] || district,
          alertChannel: effectiveChannel,
          email: email.trim(),
          emailOptIn: wantsEmail && emailConsent,
          whatsappOptIn: effectiveChannel !== "EMAIL",
          smsOptIn: smsConfigured && smsOptIn,
          voiceOptIn: voiceConfigured && voiceOptIn,
          predictiveOptIn,
          donatedRecently,
          publicListed,
          eligibilityConfirmed,
        }),
      });
      const data = (await res.json()) as {
        donor?: DonorResult & { eligibleNow: boolean };
        error?: string;
        errors?: Record<string, string>;
        retryAfterSeconds?: number;
      };
      if (!res.ok || !data.donor) {
        setErrors(
          Object.fromEntries(
            Object.entries(data.errors ?? {}).map(([field, message]) => [
              field,
              translateServerMessage(lang, message),
            ]),
          ),
        );
        if (
          typeof data.retryAfterSeconds === "number" &&
          data.retryAfterSeconds > 0
        ) {
          setFormError(
            fill(t.donorForm.errRateLimit, {
              n: Math.ceil(data.retryAfterSeconds),
            }),
          );
          setRetryAvailable(true);
          return;
        }
        setFormError(
          translateServerMessage(lang, data.error ?? t.donorForm.errGeneric),
        );
        return;
      }
      if (typeof window !== "undefined") {
        clearFormDraft(window.localStorage, DRAFT_KEYS.donor);
      }
      setDraftRestored(false);
      setDraftSaved(false);
      setResult(data.donor);
      setAvailable(data.donor.isAvailable);
      showToast({
        title: t.toast.donorRegisteredTitle,
        description: fill(t.toast.donorRegisteredBody, {
          group: data.donor.bloodGroup,
          city: data.donor.city,
          district: data.donor.district,
        }),
        variant: "success",
      });
    } catch {
      setFormError(t.donorForm.errNetwork);
      setRetryAvailable(true);
    } finally {
      setSubmitting(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const next: Record<string, string> = {};
    if (!bloodGroup) next.bloodGroup = t.donorForm.errBloodGroup;
    if (!district) next.district = t.donorForm.errDistrict;
    if (!isValidPhoneInput(phone))
      next.contactPhone = t.donorForm.errPhone;
    if (!eligibilityConfirmed) next.eligibility = t.donorForm.errEligibility;
    const trimmedEmail = email.trim();
    if (wantsEmail) {
      if (!emailConsent || !SIMPLE_EMAIL_RE.test(trimmedEmail)) {
        next.email = t.donorForm.errEmail;
      }
    } else if (trimmedEmail && !SIMPLE_EMAIL_RE.test(trimmedEmail)) {
      next.email = t.donorForm.errEmail;
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    await sendDonor();
  }

  async function copyDonorId() {
    if (!result?.donorCode) return;
    try {
      await navigator.clipboard.writeText(result.donorCode);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      showToast({
        title: t.donorForm.donorIdCopyFailed,
        variant: "error",
      });
    }
  }

  function downloadDonorId() {
    if (!result?.donorCode) return;
    const text = [
      fill(t.donorForm.donorIdFileHeader, { code: result.donorCode }),
      "",
      t.donorForm.donorIdFileIntro,
      `LINK ${result.donorCode}`,
      "",
      t.donorForm.donorIdFileCode,
      t.donorForm.donorIdFileManage,
    ].join("\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `ragatlive-donor-${result.donorCode}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function toggleAvailability() {
    setToggling(true);
    setAvailabilityError(null);
    try {
      const res = await fetch("/api/donors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contactPhone: phone, isAvailable: !available }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok) {
        const message = translateServerMessage(
          lang,
          data.error ??
            (t.donorForm.availabilityToggleError ||
              t.donorForm.availabilityError ||
              t.donorForm.availabilityToggleFailed ||
              t.donorForm.availabilityUpdateFailed ||
              t.donorForm.availabilityUpdateError ||
              t.donorForm.toggleAvailabilityError ||
              t.donorForm.toggleError ||
              t.donorForm.toggleFailed ||
              t.donorForm.errAvailability ||
              t.donorForm.errToggle ||
              t.donorForm.errAvailabilityToggle ||
              t.donorForm.errGeneric),
        );
        setAvailabilityError(message);
        showToast({ title: message, variant: "error" });
        return;
      }
      setAvailable((value) => !value);
    } catch {
      const message = t.donorForm.errNetwork;
      setAvailabilityError(message);
      showToast({ title: message, variant: "error" });
    } finally {
      setToggling(false);
    }
  }

  if (result) {
    const channelSummary = [
      result.whatsappOptIn ? t.donorForm.savedWhatsappOnly : null,
      result.smsOptIn ? t.donorForm.savedSmsOnly : null,
      result.emailOptIn
        ? fill(t.donorForm.savedEmailOnly, {
            email: result.emailMasked ?? "",
          })
        : null,
    ]
      .filter(Boolean)
      .join(" + ");

    return (
      <div className="card overflow-hidden">
        <div className="bg-gradient-to-br from-safe to-[#145435] p-6 text-white">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-white/15">
            <Check className="h-5 w-5" strokeWidth={3} />
          </span>
          <h2 className="mt-3 text-xl font-extrabold">{t.donorForm.savedTitle}</h2>
          <p className="mt-1 text-[13px] text-white/95">
            {fill(t.donorForm.savedLine, {
              group: result.bloodGroup,
              city: result.city,
              district: result.district,
            })}
          </p>
        </div>

        <div className="space-y-4 p-6">
          {result.donorCode && (
            <div className="rounded-xl border border-blood/25 bg-blood-soft/40 p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-blood">
                {t.donorForm.donorIdTitle}
              </p>
              <p className="mt-1 font-mono text-lg font-extrabold tracking-[0.12em] text-ink">
                {result.donorCode}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
                {t.donorForm.donorIdHint}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={copyDonorId}
                  className="btn btn-outline min-h-10 px-3 text-[12px]"
                >
                  {copiedId ? t.donorForm.donorIdCopied : t.donorForm.donorIdCopy}
                </button>
                <button
                  type="button"
                  onClick={downloadDonorId}
                  className="btn btn-outline min-h-10 px-3 text-[12px]"
                >
                  {t.donorForm.donorIdDownload}
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-paper px-4 py-3">
            <div>
              <p className="flex items-center gap-1.5 text-[13px] font-bold text-ink">
                <BellRing className="h-4 w-4 text-safe" />
                {t.donorForm.availableTitle}
              </p>
              <p className="mt-0.5 text-[11px] text-ink-soft">
                {available ? t.donorForm.availableBody : t.donorForm.pausedBody}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={available}
              aria-label={t.donorForm.toggleAria}
              onClick={toggleAvailability}
              disabled={toggling}
              className={cn(
                "relative h-7 w-12 shrink-0 rounded-full transition",
                available ? "bg-safe" : "bg-line-strong",
                toggling && "opacity-60",
              )}
            >
              <span
                className={cn(
                  "absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-[transform,opacity]",
                  available ? "left-6" : "left-1",
                )}
              />
            </button>
          </div>
          {availabilityError && (
            <p
              role="alert"
              className="mt-2 text-[11px] font-medium text-blood"
            >
              {availabilityError}
            </p>
          )}

          <div className="flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-safe-soft text-safe">
              {result.emailOptIn ? (
                <Mail className="h-4 w-4" />
              ) : (
                <MessageCircle className="h-4 w-4" />
              )}
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-soft">
                {t.donorForm.savedChannelsLabel}
              </p>
              <p className="text-[13px] font-semibold text-ink">
                {channelSummary}
              </p>
            </div>
          </div>

          {!result.eligibleNow && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[12px] leading-relaxed text-amber-950">
              <Droplet className="mt-0.5 h-4 w-4 shrink-0" />
              {t.donorForm.cooldownNotice}
            </div>
          )}

          <div className="flex items-start gap-2 text-[12px] leading-relaxed text-ink-soft">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-safe" />
            {t.donorForm.privacy}
          </div>

          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            <Link href="/" className="btn btn-blood flex-1 text-[13px]">
              {t.donorForm.seeRequests}
            </Link>
            <Link href="/bots" className="btn btn-outline flex-1 text-[13px]">
              {t.donorForm.whatsappBot}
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
              setAlertChannel("WHATSAPP");
              setEmail("");
              setEmailConsent(true);
              setSmsOptIn(false);
              setCopiedId(false);
              setDonatedRecently(false);
            }}
            className="text-[12px] font-medium text-ink-soft underline hover:text-ink"
          >
            {t.donorForm.registerAnother}
          </button>
        </div>
      </div>
    );
  }

  const channelOptions: Array<{
    value: AlertChannel;
    label: string;
    hint: string;
  }> = [
    {
      value: "WHATSAPP",
      label: t.donorForm.channelWhatsapp,
      hint: t.donorForm.channelWhatsappHint,
    },
    {
      value: "EMAIL",
      label: t.donorForm.channelEmail,
      hint: t.donorForm.channelEmailHint,
    },
    {
      value: "BOTH",
      label: t.donorForm.channelBoth,
      hint: t.donorForm.channelBothHint,
    },
  ];

  const readbackText = fill(t.donorForm.voiceReadback, {
    name: name.trim() || t.donorForm.voiceNotSet,
    bloodGroup: bloodGroup || t.donorForm.voiceNotSet,
    district: district || t.donorForm.voiceNotSet,
    city: city || t.donorForm.voiceNotSet,
    phone: phone.trim() || t.donorForm.voiceNotSet,
  });

  function fillDonorVoice(transcript: string) {
    const next = fillDonorFieldsFromSpeech(
      { name, phone, bloodGroup, district, city },
      transcript,
    );
    setName(next.name);
    setPhone(next.phone);
    setBloodGroup(next.bloodGroup);
    setDistrict(next.district);
    setCity(next.city);
    if (next.phone.trim() !== verifiedPhone) {
      setPhoneVerified(false);
      setPublicListed(false);
      setOtpSent(false);
      setOtpCode("");
      setOtpError(null);
    }
    setChannelVerify(null);
    setVerifyError(null);
    setErrors({});
    setFormError(null);
    setSpeechStatus("");
  }

  function readAloud() {
    if (!speakText(readbackText, lang)) {
      setSpeechStatus(t.donorForm.voiceSpeakUnavailable);
      return;
    }
    setSpeechStatus(t.donorForm.voiceSpeakDone);
  }

  return (
    <form onSubmit={submit} className="card p-5 sm:p-6">
      <div className="mb-5 flex items-start gap-2 rounded-xl border border-line bg-paper px-3.5 py-3 text-[12px] leading-relaxed text-ink-soft">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-safe" />
        {t.donorForm.eligibilityGuide}
      </div>
      <section className="mb-5 rounded-xl border border-line bg-paper p-4">
        <h2 className="text-sm font-bold uppercase tracking-[0.1em] text-ink-soft">
          {t.donorForm.voiceTitle}
        </h2>
        <p className="mt-2 text-[12px] leading-relaxed text-ink-soft">
          {t.donorForm.voiceHelp}
        </p>
        <VoiceButton
          className="mt-3"
          onTranscript={fillDonorVoice}
          labels={{
            start: t.donorForm.voiceStart,
            listening: t.donorForm.voiceListening,
            done: t.donorForm.voiceDone,
            unavailable: t.donorForm.voiceUnavailable,
            error: t.donorForm.voiceError,
          }}
        />
        <div className="mt-3">
          <button
            type="button"
            onClick={readAloud}
            className="btn btn-outline min-h-11 px-4 text-[13px]"
          >
            <Volume2 className="h-4 w-4" aria-hidden />
            <span>{t.donorForm.voiceReadAloud}</span>
          </button>
          <p
            role="status"
            aria-live="polite"
            className="mt-1.5 text-[11px] text-ink-soft"
          >
            {speechStatus}
          </p>
          <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
            {readbackText}
          </p>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="donor-name">
            {t.donorForm.name}{" "}
            <span className="font-normal normal-case">{t.common.optional}</span>
          </label>
          <input
            id="donor-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t.donorForm.namePlaceholder}
            className="field"
          />
        </div>
        <div>
          <label className="label" htmlFor="donor-phone">
            {t.donorForm.phone}
          </label>
          <div className="flex overflow-hidden rounded-xl border border-line-strong bg-white focus-within:border-blood focus-within:ring-3 focus-within:ring-blood/15">
            <span className="flex items-center border-r border-line bg-paper px-3 text-[13px] font-semibold text-ink-soft">
              +{COUNTRY.phone.callingCode}
            </span>
            <input
              id="donor-phone"
              inputMode="numeric"
              value={phone}
              onChange={(event) => {
                const next = event.target.value;
                setPhone(next);
                if (next.trim() !== verifiedPhone) {
                  setPhoneVerified(false);
                  setPublicListed(false);
                  setOtpSent(false);
                  setOtpCode("");
                  setOtpError(null);
                }
                setChannelVerify(null);
                setVerifyError(null);
              }}
              placeholder="98XXXXXXXX"
              className="h-11 w-full border-0 px-3 text-[15px] text-ink focus:outline-none placeholder:text-ink-soft focus:border-blood focus:ring-3 focus:ring-blood/15"
            />
          </div>
          {errors.contactPhone && <FieldError message={errors.contactPhone} />}

          <div className="mt-2 space-y-2">
            {phoneVerified ? (
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-safe">
                <Check className="h-3.5 w-3.5" /> {t.common.phoneVerified}
              </p>
            ) : otpSent ? (
              <div className="flex items-center gap-2">
                <input
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) =>
                    setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder={t.common.otpCode}
                  className="h-11 w-28 rounded-lg border border-line-strong bg-white px-2 text-[13px] focus:outline-none focus:border-blood focus:ring-3 focus:ring-blood/15"
                />
                <button
                  type="button"
                  onClick={verifyOtp}
                  disabled={verifyingOtp}
                  className="h-11 rounded-lg bg-blood px-3 text-[12px] font-semibold text-white disabled:opacity-60"
                >
                  {verifyingOtp ? t.common.verifying : t.common.verify}
                </button>
                <button
                  type="button"
                  onClick={sendOtp}
                  disabled={sendingOtp}
                  className="inline-flex min-h-11 items-center text-[11px] font-semibold text-ink-soft underline"
                >
                  {t.common.resend}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={sendOtp}
                disabled={sendingOtp || !phone.trim()}
                className="inline-flex min-h-11 items-center text-[11px] font-semibold text-blood underline disabled:opacity-60"
              >
                {sendingOtp ? t.common.sending : t.donorForm.verifyPhoneOptional}
              </button>
            )}
            {otpError && (
              <p className="text-[11px] font-medium text-blood">{otpError}</p>
            )}

            {!phoneVerified && (
              <div className="space-y-1 border-t border-line pt-2">
                <div className="flex flex-wrap gap-x-4">
                  <button
                    type="button"
                    onClick={() => startChannelVerify("telegram")}
                    disabled={startingVerify !== null || !phone.trim()}
                    className="inline-flex min-h-11 items-center text-[11px] font-semibold text-blood underline disabled:opacity-60"
                  >
                    {startingVerify === "telegram"
                      ? t.donorForm.telegramStarting
                      : t.donorForm.telegramVerify}
                  </button>
                  <button
                    type="button"
                    onClick={() => startChannelVerify("whatsapp")}
                    disabled={startingVerify !== null || !phone.trim()}
                    className="inline-flex min-h-11 items-center text-[11px] font-semibold text-blood underline disabled:opacity-60"
                  >
                    {startingVerify === "whatsapp"
                      ? t.donorForm.telegramStarting
                      : t.donorForm.whatsappVerify}
                  </button>
                </div>
                {channelVerify && (
                  <div className="mt-1 rounded-lg bg-paper px-2.5 py-2">
                    <a
                      href={channelVerify.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-blood underline"
                    >
                      {channelVerify.channel === "whatsapp"
                        ? t.donorForm.whatsappOpen
                        : t.donorForm.telegramOpen}
                    </a>
                    <p className="mt-0.5 text-[11px] text-ink-soft">
                      {channelVerify.channel === "whatsapp"
                        ? t.donorForm.whatsappWaiting
                        : t.donorForm.telegramWaiting}
                    </p>
                  </div>
                )}
                <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
                  {t.donorForm.channelFreeNote}
                </p>
                {verifyError && (
                  <p className="mt-1 text-[11px] font-medium text-blood">
                    {verifyError}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mt-5">
        <span className="label">{t.donorForm.bloodGroup}</span>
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

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="donor-district">
            {t.donorForm.district}
          </label>
          <DistrictPicker
            value={district}
            onChange={(value) => {
              setDistrict(value);
              setCity("");
            }}
            placeholder={t.donorForm.selectDistrict}
          />
          {errors.district && <FieldError message={errors.district} />}
        </div>
        <div>
          <label className="label" htmlFor="donor-city">
            {t.donorForm.city}
          </label>
          <CityPicker
            district={district}
            value={city}
            onChange={setCity}
            placeholder={districtInfo?.cities[0] ?? t.donorForm.cityPlaceholder}
          />
        </div>
      </div>

      <details className="mt-5 rounded-xl border border-line bg-paper">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between px-3.5 py-3 text-[13px] font-bold text-ink">
          {t.donorForm.alertSettings}
        </summary>
        <div className="mt-2 rounded-xl border border-line bg-paper p-4">
        <span className="label mb-1">{t.donorForm.alertChannelLabel}</span>
        <p className="text-[12px] leading-relaxed text-ink-soft">
          {t.donorForm.alertChannelHint}
        </p>

        <div
          role="radiogroup"
          aria-label={t.donorForm.alertChannelLabel}
          className="mt-3 grid gap-2 sm:grid-cols-3"
        >
          {channelOptions.map((option) => {
            const active = alertChannel === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  setAlertChannel(option.value);
                  setErrors((prev) => {
                    if (!prev.email) return prev;
                    const next = { ...prev };
                    delete next.email;
                    return next;
                  });
                }}
                className={cn(
                  "rounded-xl border px-3 py-2.5 text-left transition",
                  active
                    ? "border-blood bg-white shadow-xs"
                    : "border-line-strong bg-white/70 hover:border-ink/30 hover:bg-white",
                )}
              >
                <span className="flex items-center justify-between text-[13px] font-bold text-ink">
                  {option.label}
                  <span
                    className={cn(
                      "h-3.5 w-3.5 rounded-full border",
                      active
                        ? "border-4 border-blood bg-white"
                        : "border-ink-soft/50 bg-white",
                    )}
                  />
                </span>
                <span className="mt-0.5 block text-[11px] text-ink-soft">
                  {option.hint}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 space-y-2.5 border-t border-line pt-3">
            {smsConfigured && (
              <label className="flex cursor-pointer items-start gap-2.5 text-[12px] leading-relaxed text-ink-soft">
                <input
                  type="checkbox"
                  checked={smsOptIn}
                  onChange={(event) => setSmsOptIn(event.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-blood"
                />
                <span>{t.donorForm.smsOptInLabel}</span>
              </label>
            )}
            {voiceConfigured && (
              <label className="flex cursor-pointer items-start gap-2.5 text-[12px] leading-relaxed text-ink-soft">
                <input
                  type="checkbox"
                  checked={voiceOptIn}
                  onChange={(event) => setVoiceOptIn(event.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-blood"
                />
                <span>{t.donorForm.voiceOptInLabel}</span>
              </label>
            )}
            <label className="flex cursor-pointer items-start gap-2.5 text-[12px] leading-relaxed text-ink-soft">
              <input
                type="checkbox"
                checked={predictiveOptIn}
                onChange={(event) => setPredictiveOptIn(event.target.checked)}
                className="mt-0.5 h-4 w-4 accent-blood"
              />
              <span>{t.donorForm.predictiveOptInLabel}</span>
            </label>
            <div>
              <label className="label" htmlFor="donor-email">
                {wantsEmail
                  ? t.donorForm.emailLabel
                  : t.donorForm.emailOptionalLabel}
              </label>
              <input
                id="donor-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => {
                  const next = event.target.value;
                  setEmail(next);
                  if (next.trim() !== verifiedEmail) {
                    setEmailVerified(false);
                    setPublicListed(false);
                    setEmailOtpSent(false);
                    setEmailOtpCode("");
                    setEmailOtpError(null);
                  }
                }}
                placeholder={t.donorForm.emailPlaceholder}
                className="field"
              />
              {errors.email && <FieldError message={errors.email} />}
              {emailDelivery === "off" ? (
                <p className="mt-1 text-[11px] leading-relaxed font-medium text-urgent">
                  {t.donorForm.emailUnavailableNote}
                </p>
              ) : (
                <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
                  {t.donorForm.emailVerifyHint}
                </p>
              )}
              {emailDelivery === "test" && (
                <p className="mt-1 text-[11px] leading-relaxed font-medium text-urgent">
                  {t.donorForm.emailTestNote}
                </p>
              )}

              {emailDelivery !== "off" && (
              <div className="mt-2 space-y-2">
                {emailVerified ? (
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-safe">
                    <Check className="h-3.5 w-3.5" /> {t.donorForm.emailOtpVerified}
                  </p>
                ) : emailOtpSent ? (
                  <div className="flex items-center gap-2">
                    <input
                      inputMode="numeric"
                      maxLength={6}
                      value={emailOtpCode}
                      onChange={(event) =>
                        setEmailOtpCode(
                          event.target.value.replace(/\D/g, "").slice(0, 6),
                        )
                      }
                      placeholder={t.common.otpCode}
                      aria-label={t.donorForm.emailOtpVerified}
                      className="h-11 w-28 rounded-lg border border-line-strong bg-white px-2 text-[13px] focus:outline-none focus:border-blood focus:ring-3 focus:ring-blood/15"
                    />
                    <button
                      type="button"
                      onClick={verifyEmailCode}
                      disabled={verifyingEmailOtp}
                      className="h-11 rounded-lg bg-blood px-3 text-[12px] font-semibold text-white disabled:opacity-60"
                    >
                      {verifyingEmailOtp
                        ? t.common.verifying
                        : t.donorForm.emailOtpVerify}
                    </button>
                    <button
                      type="button"
                      onClick={sendEmailOtp}
                      disabled={sendingEmailOtp}
                      className="inline-flex min-h-11 items-center text-[11px] font-semibold text-ink-soft underline"
                    >
                      {t.common.resend}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={sendEmailOtp}
                    disabled={sendingEmailOtp}
                    className="inline-flex min-h-11 items-center text-[11px] font-semibold text-ink-soft underline disabled:opacity-60"
                  >
                    {sendingEmailOtp
                      ? t.common.sending
                      : t.donorForm.emailOtpSend}
                  </button>
                )}
                {emailOtpError && (
                  <p className="text-[11px] font-medium text-blood">{emailOtpError}</p>
                )}
              </div>
              )}
            </div>

            {wantsEmail && (
              <label className="flex cursor-pointer items-start gap-2.5 text-[12px] leading-relaxed text-ink-soft">
                <input
                  type="checkbox"
                  checked={emailConsent}
                  onChange={(event) => setEmailConsent(event.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-blood"
                />
                <span>{t.donorForm.emailOptInConsent}</span>
              </label>
            )}
        </div>
      </div>

      <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-line-strong bg-paper px-3.5 py-3">
        <input
          type="checkbox"
          checked={donatedRecently}
          onChange={(event) => setDonatedRecently(event.target.checked)}
          className="mt-0.5 h-4 w-4 accent-blood"
        />
        <span className="text-[12px] leading-relaxed text-ink-soft">
          {t.donorForm.donatedRecently}
        </span>
      </label>

      <label
        className={`mt-2 flex items-start gap-3 rounded-xl border border-line-strong bg-paper px-3.5 py-3 ${
          canList ? "cursor-pointer" : "cursor-not-allowed opacity-70"
        }`}
      >
        <input
          type="checkbox"
          checked={publicListed}
          disabled={!canList}
          onChange={(event) => {
            if (canList) setPublicListed(event.target.checked);
          }}
          className="mt-0.5 h-4 w-4 accent-blood"
        />
        <span className="text-[12px] leading-relaxed text-ink-soft">
          {t.donorForm.publicListed}
          <span className="mt-1 block text-[11px] text-ink-soft">
            {t.donorForm.publicOffHint}
          </span>
          {!canList && (
            <span className="mt-1 block text-[11px] font-semibold text-ink">
              {t.donorForm.verifyToList}
            </span>
          )}
        </span>
      </label>
      </details>

      {draftRestored && (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink-soft"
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

      {formError && (
        <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-blood/25 bg-blush px-3 py-2.5 text-[12px] font-medium text-blood-dark">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <div>
            <p>{formError}</p>
            {retryAvailable && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void sendDonor()}
                className="mt-1.5 inline-flex min-h-9 items-center font-semibold text-blood underline disabled:opacity-60"
              >
                {t.common.tryAgain}
              </button>
            )}
          </div>
        </div>
      )}

      <div className="mt-4 rounded-xl border border-line bg-paper px-3.5 py-3 text-[12px] leading-relaxed text-ink-soft">
        {t.donorForm.eligibilityEducation}
      </div>
      <label className="mt-3 flex items-start gap-3 rounded-xl border border-line-strong bg-paper px-3.5 py-3">
        <input
          type="checkbox"
          checked={eligibilityConfirmed}
          onChange={(event) => setEligibilityConfirmed(event.target.checked)}
          className="mt-0.5 h-4 w-4 accent-blood"
        />
        <span className="text-[12px] leading-relaxed text-ink-soft">
          {t.donorForm.eligibilityConfirmLabel}
        </span>
      </label>
      {errors.eligibility && (
        <p className="mt-1 text-[11px] font-semibold text-red-600">{errors.eligibility}</p>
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
        {submitting ? t.donorForm.submitting : t.donorForm.submit}
      </button>
      <p className="mt-2 text-center text-[11px] text-ink-soft">
        {t.donorForm.noAccountShort}
      </p>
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

export function ManageAlerts() {
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [verifiedName, setVerifiedName] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [showEmailPrefs, setShowEmailPrefs] = useState(false);
  const [showDistrictPrefs, setShowDistrictPrefs] = useState(false);
  const [prefDistricts, setPrefDistricts] = useState<string[]>([]);
  const [prefGroups, setPrefGroups] = useState<string[]>([]);
  const [predictiveOptIn, setPredictiveOptIn] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<
    | "pause"
    | "resume"
    | "email-on"
    | "email-off"
    | "predictive-on"
    | "predictive-off"
    | "send"
    | "verify"
    | null
  >(null);
  const { lang, t } = useLang();

  useEffect(() => {
    let cancelled = false;
    async function loadClaim() {
      try {
        const res = await fetch("/api/donors/claim", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          donor?: { name: string; predictiveOptIn?: boolean } | null;
        };
        if (!cancelled) {
          setVerifiedName(data.donor?.name ?? null);
          setPredictiveOptIn(Boolean(data.donor?.predictiveOptIn));
        }
      } catch {
        // Offline: keep the verify form.
      } finally {
        if (!cancelled) setChecking(false);
      }
    }
    void loadClaim();
    const onClaimed = () => void loadClaim();
    const onForgotten = () => {
      setVerifiedName(null);
      setOtpSent(false);
      setCode("");
      setPhone("");
    };
    window.addEventListener("ragat:donor-claimed", onClaimed);
    window.addEventListener("ragat:donor-forgotten", onForgotten);
    return () => {
      cancelled = true;
      window.removeEventListener("ragat:donor-claimed", onClaimed);
      window.removeEventListener("ragat:donor-forgotten", onForgotten);
    };
  }, []);

  async function sendCode() {
    setMessage(null);
    if (!isValidPhoneInput(phone)) {
      setMessage(t.donorForm.errPhone);
      return;
    }
    setBusy("send");
    try {
      const res = await fetch("/api/verify/phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setMessage(
          translateServerMessage(lang, data.error ?? t.donorForm.manageVerifyError),
        );
        return;
      }
      setOtpSent(true);
    } catch {
      setMessage(t.donorForm.manageNetwork);
    } finally {
      setBusy(null);
    }
  }

  async function verifyPhone(event: React.FormEvent) {
    event.preventDefault();
    setMessage(null);
    if (!/^\d{6}$/.test(code.trim())) {
      setMessage(t.donorForm.manageCodeLabel);
      return;
    }
    setBusy("verify");
    try {
      const res = await fetch("/api/donors/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code: code.trim() }),
      });
      const data = (await res.json()) as {
        donor?: { name: string; predictiveOptIn?: boolean };
        error?: string;
      };
      if (!res.ok || !data.donor) {
        setMessage(
          translateServerMessage(lang, data.error ?? t.donorForm.manageVerifyError),
        );
        return;
      }
      setVerifiedName(data.donor.name);
      setPredictiveOptIn(Boolean(data.donor.predictiveOptIn));
      setOtpSent(false);
      setCode("");
      setPhone("");
      window.dispatchEvent(new Event("ragat:donor-claimed"));
    } catch {
      setMessage(t.donorForm.manageNetwork);
    } finally {
      setBusy(null);
    }
  }

  async function update(isAvailable: boolean) {
    setBusy(isAvailable ? "resume" : "pause");
    setMessage(null);
    try {
      const res = await fetch("/api/donors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAvailable }),
      });
      const data = (await res.json()) as {
        donor?: { name: string; isAvailable: boolean };
        error?: string;
      };
      if (!res.ok || !data.donor) {
        setMessage(
          translateServerMessage(lang, data.error ?? t.donorForm.manageError),
        );
        return;
      }
      setMessage(
        data.donor.isAvailable
          ? t.donorForm.manageSaved
          : t.donorForm.managePaused,
      );
    } catch {
      setMessage(t.donorForm.manageNetwork);
    } finally {
      setBusy(null);
    }
  }

  async function updateEmail(enable: boolean) {
    const trimmedEmail = email.trim();
    if (enable && !SIMPLE_EMAIL_RE.test(trimmedEmail)) {
      setMessage(t.donorForm.errEmail);
      return;
    }

    setBusy(enable ? "email-on" : "email-off");
    setMessage(null);
    try {
      const res = await fetch("/api/donors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(enable ? { email: trimmedEmail } : {}),
          emailOptIn: enable,
        }),
      });
      const data = (await res.json()) as {
        donor?: { emailOptIn: boolean; emailMasked: string | null };
        error?: string;
      };
      if (!res.ok || !data.donor) {
        setMessage(
          translateServerMessage(lang, data.error ?? t.donorForm.manageError),
        );
        return;
      }
      setMessage(
        data.donor.emailOptIn
          ? fill(t.donorForm.manageEmailSaved, {
              email: data.donor.emailMasked ?? trimmedEmail,
            })
          : t.donorForm.manageEmailDisabled,
      );
    } catch {
      setMessage(t.donorForm.manageNetwork);
    } finally {
      setBusy(null);
    }
  }

  async function updatePredictive(enable: boolean) {
    setBusy(enable ? "predictive-on" : "predictive-off");
    setMessage(null);
    try {
      const res = await fetch("/api/donors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ predictiveOptIn: enable }),
      });
      const data = (await res.json()) as {
        donor?: { predictiveOptIn?: boolean };
        error?: string;
      };
      if (!res.ok || !data.donor) {
        setMessage(
          translateServerMessage(lang, data.error ?? t.donorForm.manageError),
        );
        return;
      }
      setPredictiveOptIn(Boolean(data.donor.predictiveOptIn));
      setMessage(
        data.donor.predictiveOptIn
          ? t.donorForm.managePredictiveSaved
          : t.donorForm.managePredictiveDisabled,
      );
    } catch {
      setMessage(t.donorForm.manageNetwork);
    } finally {
      setBusy(null);
    }
  }

  async function updatePreferences() {
    if (!verifiedName) return;
    setBusy("email-on");
    setMessage(null);
    try {
      const res = await fetch("/api/donors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alertDistricts: prefDistricts,
          alertBloodGroups: prefGroups,
        }),
      });
      const data = (await res.json()) as { donor?: unknown; error?: string };
      if (!res.ok) {
        setMessage(
          translateServerMessage(lang, data.error ?? t.donorForm.manageError),
        );
        return;
      }
      setMessage(t.donorForm.manageSaved);
    } catch {
      setMessage(t.donorForm.manageNetwork);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="rounded-xl border border-line bg-white p-4">
      <p className="text-[12px] font-bold text-ink">{t.donorForm.manageTitle}</p>
      <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
        {t.donorForm.manageBody}
      </p>

      {checking ? null : !verifiedName ? (
        <div className="mt-2.5 space-y-2">
          <input
            inputMode="numeric"
            autoComplete="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="98XXXXXXXX"
            aria-label={t.donorForm.managePhoneLabel}
            className="field h-11 text-[13px]"
          />
          <button
            type="button"
            onClick={() => void sendCode()}
            disabled={!phone || otpSent || busy !== null}
            className="btn btn-outline min-h-11 w-full px-2 text-[12px] disabled:opacity-50"
          >
            {busy === "send" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : null}
            {otpSent ? t.donorForm.manageCodeSent : t.donorForm.manageSendCode}
          </button>
          {otpSent && (
            <form onSubmit={verifyPhone} className="space-y-2">
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder={t.donorForm.manageCodeLabel}
                aria-label={t.donorForm.manageCodeLabel}
                className="field h-11 text-[13px]"
              />
              <button
                type="submit"
                disabled={!code.trim() || busy !== null}
                className="btn btn-blood min-h-11 w-full px-2 text-[12px] disabled:opacity-50"
              >
                {busy === "verify" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5" />
                )}
                {t.donorForm.manageVerify}
              </button>
            </form>
          )}
        </div>
      ) : (
        <>
          <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-safe">
            <ShieldCheck className="h-3.5 w-3.5" />
            {fill(t.donorForm.manageVerified, { name: verifiedName })}
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => update(false)}
              disabled={busy !== null}
              className="btn btn-outline min-h-11 flex-1 px-2 text-[12px] disabled:opacity-50"
            >
              {busy === "pause" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : null}
              {t.donorForm.pause}
            </button>
            <button
              type="button"
              onClick={() => update(true)}
              disabled={busy !== null}
              className="btn btn-outline min-h-11 flex-1 px-2 text-[12px] disabled:opacity-50"
            >
              {busy === "resume" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : null}
              {t.donorForm.resume}
            </button>
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-3 rounded-lg border border-line bg-paper px-3 py-2">
            <div>
              <p className="text-[11px] font-bold text-ink">
                {t.donorForm.managePredictiveToggle}
              </p>
              <p className="text-[11px] leading-relaxed text-ink-soft">
                {t.donorForm.managePredictiveBody}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={predictiveOptIn}
              aria-label={t.donorForm.managePredictiveAria}
              onClick={() => void updatePredictive(!predictiveOptIn)}
              disabled={busy !== null}
              className={cn(
                "relative h-7 w-12 shrink-0 rounded-full transition",
                predictiveOptIn ? "bg-safe" : "bg-line-strong",
                busy !== null && "opacity-60",
              )}
            >
              <span
                className={cn(
                  "absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-[transform,opacity]",
                  predictiveOptIn ? "left-6" : "left-1",
                )}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowEmailPrefs((prev) => !prev)}
            className="mt-3 flex min-h-11 items-center gap-1.5 text-[11px] font-semibold text-blood underline hover:text-blood-dark"
          >
            <Mail className="h-3 w-3" />
            {t.donorForm.manageEmailToggle}
          </button>

          {showEmailPrefs && (
            <div className="mt-2.5 space-y-2 border-t border-line pt-2.5">
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={t.donorForm.manageEmailPlaceholder}
                className="field h-11 text-[12px]"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => updateEmail(true)}
                  disabled={!email.trim() || busy !== null}
                  className="btn btn-blood min-h-8 flex-1 px-2 text-[11px] disabled:opacity-50"
                >
                  {busy === "email-on" ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : null}
                  {t.donorForm.manageSaveEmail}
                </button>
                <button
                  type="button"
                  onClick={() => updateEmail(false)}
                  disabled={busy !== null}
                  className="btn btn-outline min-h-8 px-2.5 text-[11px] disabled:opacity-50"
                >
                  {busy === "email-off" ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : null}
                  {t.donorForm.manageEmailOff}
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowDistrictPrefs((prev) => !prev)}
            className="mt-3 flex min-h-11 items-center gap-1.5 text-[11px] font-semibold text-blood underline hover:text-blood-dark"
          >
            <MapPin className="h-3 w-3" />
            Cross-district preferences
          </button>

          {showDistrictPrefs && (
            <div className="mt-2.5 space-y-2 border-t border-line pt-2.5">
              <p className="text-[11px] text-ink-soft">
                Leave empty to only receive alerts in your home district.
              </p>
              <div className="max-h-32 overflow-auto rounded border border-line p-2">
                {DISTRICTS.map((d) => (
                  <label key={d.name} className="flex min-h-11 items-center gap-2 text-[11px]">
                    <input
                      type="checkbox"
                      checked={prefDistricts.includes(d.name)}
                      onChange={(e) =>
                        setPrefDistricts((prev) =>
                          e.target.checked
                            ? [...prev, d.name]
                            : prev.filter((x) => x !== d.name),
                        )
                      }
                    />
                    {d.name}
                  </label>
                ))}
              </div>
              <p className="text-[11px] text-ink-soft">
                {t.donorForm.alertGroupsLabel}
              </p>
              <div className="flex flex-wrap gap-2">
                {BLOOD_GROUPS.map((g) => (
                  <label key={g} className="flex items-center gap-1 text-[11px]">
                    <input
                      type="checkbox"
                      checked={prefGroups.includes(g)}
                      onChange={(e) =>
                        setPrefGroups((prev) =>
                          e.target.checked
                            ? [...prev, g]
                            : prev.filter((x) => x !== g),
                        )
                      }
                    />
                    {g}
                  </label>
                ))}
              </div>
              <button
                type="button"
                onClick={updatePreferences}
                disabled={busy !== null}
                className="btn btn-blood min-h-8 w-full px-2 text-[11px] disabled:opacity-50"
              >
                Save preferences
              </button>
            </div>
          )}
        </>
      )}

      {message && (
        <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">{message}</p>
      )}
    </div>
  );
}
