import { getActiveCountryPack } from "@/data/countries";
import { duplicateRequestMessage } from "@/shared/anti-abuse";
import { dispatchDonorAlerts, type AlertDispatchResult } from "@/server/alerts";
import { LIMITS, rateLimit } from "@/server/rate-limit";
import {
  countActiveRequestsForPhone,
  createRequestDetailed,
  findRecentDuplicateRequest,
  getRequestByCode,
  isPhoneVerified,
  isVerifiedHospital,
  findRequestByIdempotencyKey,
  recordDonorNoShow,
  listDonorResponses,
  recordDonorCheckIn,
  recordDonorFulfillment,
  setRequestOutcomeByDonor,
  listMatchingBloodBankStock,
  recordBloodBankFallback,
  markBankFallbackRecorded,
} from "@/server/db";
import { DEFAULT_BLOOD_COMPONENT, isBloodComponent } from "@/shared/blood-component";
import type { BloodComponent, BloodGroup, BloodRequest, RequestSource, Urgency } from "@/shared/types";
import { URGENCIES } from "@/shared/types";
import { isBloodGroup, normalizePhone } from "@/shared/utils";

const COUNTRY = getActiveCountryPack();

/**
 * Request creation, shared by the web API and the WhatsApp bot.
 *
 * Both channels used to carry their own copy of these rules and had already
 * drifted: the bot skipped the per-phone limits and the active-request cap, so
 * a number could post without bound by messaging. Everything that decides
 * whether a request may exist lives here; the route and the bot only translate
 * the outcome into HTTP or into message text.
 */

/** More than this many live requests from one number is spam, not an emergency. */
export const MAX_ACTIVE_REQUESTS = 3;

export type CreateRequestChannel = "WEB" | "WHATSAPP";

/** Raw input, as it arrives from a JSON body or from the bot's draft. */
export interface CreateRequestInput {
  bloodGroup?: unknown;
  component?: unknown;
  unitsNeeded?: unknown;
  urgency?: unknown;
  patientName?: unknown;
  hospitalName?: unknown;
  hospitalNames?: unknown;
  city?: unknown;
  district?: unknown;
  contactPhone?: unknown;
  notes?: unknown;
  idempotencyKey?: unknown;
}

export interface ValidRequestInput {
  bloodGroup: BloodGroup;
  component: BloodComponent;
  unitsNeeded: number;
  urgency: Urgency;
  patientName: string | null;
  hospitalName: string;
  city: string;
  district: string;
  contactPhone: string;
  notes: string | null;
  source: RequestSource;
  idempotencyKey: string | null;
}

export type CreateRequestOutcome =
  | { ok: true; request: BloodRequest; alerts: AlertDispatchResult; idempotent?: boolean }
  | { ok: false; reason: "invalid"; fieldErrors: Record<string, string> }
  | { ok: false; reason: "duplicate"; duplicate: BloodRequest; message: string }
  | {
      ok: false;
      reason: "rate-limited";
      message: string;
      retryAfterSeconds: number;
    }
  | { ok: false; reason: "too-many-active"; activeCount: number; message: string };

export interface CreateRequestOptions {
  channel: CreateRequestChannel;
  /** Site origin, used for the live link in donor alerts. */
  origin: string;
  /** Client address, for the per-IP limit. Omit for non-HTTP channels. */
  ip?: string;
  /** The WhatsApp id of the sender; defaults to the contact number. */
  requesterWaId?: string;
}

function text(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

/**
 * Field checks shared by both channels. Returns the normalised values so the
 * caller never has to re-derive them (the route used to repeat this work).
 */
export function validateRequestInput(
  input: CreateRequestInput,
  channel: CreateRequestChannel,
): { ok: true; value: ValidRequestInput } | {
  ok: false;
  fieldErrors: Record<string, string>;
} {
  const fieldErrors: Record<string, string> = {};

  const bloodGroup = input.bloodGroup;
  if (!isBloodGroup(bloodGroup)) {
    fieldErrors.bloodGroup = "Choose a valid blood group.";
  }

  const component =
    input.component === undefined ||
    input.component === null ||
    input.component === ""
      ? DEFAULT_BLOOD_COMPONENT
      : isBloodComponent(input.component)
        ? input.component
        : null;
  if (!component) {
    fieldErrors.component = "Choose a valid blood component.";
  }

  let hospitalName = text(input.hospitalName);
  if (Array.isArray(input.hospitalNames)) {
    const names = input.hospitalNames
      .map((value) => text(value))
      .filter((value) => value.length > 0);
    if (names.length > 0) hospitalName = names.join(", ");
  }
  if (hospitalName.length < 2) {
    fieldErrors.hospitalName = "Hospital name is required.";
  }

  const district = text(input.district);
  if (district.length < 2) {
    fieldErrors.district = "Choose a district.";
  }

  const phone = normalizePhone(text(input.contactPhone));
  if (!phone) {
    fieldErrors.contactPhone = `Enter a valid ${COUNTRY.demonym} mobile number (${COUNTRY.phone.placeholderHint}).`;
  }

  const units = Number(input.unitsNeeded ?? 1);
  if (!Number.isFinite(units) || units < 1 || units > 10) {
    fieldErrors.unitsNeeded = "Units must be between 1 and 10.";
  }

  if (Object.keys(fieldErrors).length > 0 || !phone || !component) {
    return { ok: false, fieldErrors };
  }

  const urgency = URGENCIES.includes(input.urgency as Urgency)
    ? (input.urgency as Urgency)
    : "URGENT";
  const city = text(input.city) || district;
  const notes = text(input.notes).slice(0, 300);
  const patientName = text(input.patientName).slice(0, 100);
  const idempotencyKey = text(input.idempotencyKey).slice(0, 64) || null;

  return {
    ok: true,
    value: {
      bloodGroup: bloodGroup as BloodGroup,
      component,
      unitsNeeded: Math.round(units),
      urgency,
      patientName: patientName || null,
      hospitalName,
      city,
      district,
      contactPhone: phone,
      notes: notes || null,
      source: channel === "WEB" ? "WEB" : "WHATSAPP",
      idempotencyKey,
    },
  };
}

/**
 * Create a request once every rule passes. Returns the outcome instead of
 * throwing, so each caller can speak its own language (HTTP status, message).
 */
export async function createBloodRequest(
  input: CreateRequestInput,
  options: CreateRequestOptions,
): Promise<CreateRequestOutcome> {
  const validated = validateRequestInput(input, options.channel);
  if (!validated.ok) {
    return { ok: false, reason: "invalid", fieldErrors: validated.fieldErrors };
  }
  const value = validated.value;

  // Spam guards. The bot has no client address, so it skips only the per-IP
  // window; the per-phone windows apply to both channels.
  const perPhone = await rateLimit(
    `create:${value.contactPhone}`,
    LIMITS.createRequestPerPhone,
  );
  if (!perPhone.allowed) {
    return {
      ok: false,
      reason: "rate-limited",
      message:
        "Too many requests from this number. Please wait a few minutes and try again.",
      retryAfterSeconds: perPhone.retryAfterSeconds,
    };
  }
  const perPhoneDay = await rateLimit(
    `create-day:${value.contactPhone}`,
    LIMITS.createRequestPerPhoneDaily,
  );
  if (!perPhoneDay.allowed) {
    return {
      ok: false,
      reason: "rate-limited",
      message:
        "Too many requests from this number today. Please wait before posting another.",
      retryAfterSeconds: perPhoneDay.retryAfterSeconds,
    };
  }
  if (options.ip) {
    const perIp = await rateLimit(`create-ip:${options.ip}`, LIMITS.createRequestPerIp);
    if (!perIp.allowed) {
      return {
        ok: false,
        reason: "rate-limited",
        message:
          "Too many requests from this connection. Please wait a few minutes and try again.",
        retryAfterSeconds: perIp.retryAfterSeconds,
      };
    }
  }

  // Idempotency: a retried POST with the same client key must return the
  // request that was already created instead of posting a second one.
  if (value.idempotencyKey) {
    const existing = await findRequestByIdempotencyKey(value.idempotencyKey);
    if (existing) {
      return {
        ok: true,
        request: existing,
        alerts: {
          configured: false,
          matched: 0,
          sent: 0,
          failed: 0,
          telegramSent: 0,
          telegramFailed: 0,
          discordSent: 0,
          discordFailed: 0,
          smsFallbackSent: 0,
        } as AlertDispatchResult,
        idempotent: true,
      };
    }
  }

  // A second copy of the same request is noise on the board and wastes donor
  // alerts. Point the requester at the request they already have instead.
  const duplicate = await findRecentDuplicateRequest({
    phone: value.contactPhone,
    bloodGroup: value.bloodGroup,
    district: value.district,
    hospitalName: value.hospitalName,
    patientName: value.patientName,
  });
  // An idempotent retry may look like a content duplicate once the original
  // is committed; treat it as success instead of a duplicate rejection.
  if (duplicate && value.idempotencyKey && duplicate.idempotencyKey === value.idempotencyKey) {
    return {
      ok: true,
      request: duplicate,
      alerts: {
        configured: false,
        matched: 0,
        sent: 0,
        failed: 0,
        telegramSent: 0,
        telegramFailed: 0,
        discordSent: 0,
        discordFailed: 0,
        smsFallbackSent: 0,
      } as AlertDispatchResult,
      idempotent: true,
    };
  }
  if (duplicate) {
    return {
      ok: false,
      reason: "duplicate",
      duplicate,
      message: duplicateRequestMessage(duplicate),
    };
  }

  const activeCount = await countActiveRequestsForPhone(value.contactPhone);
  if (activeCount >= MAX_ACTIVE_REQUESTS) {
    return {
      ok: false,
      reason: "too-many-active",
      activeCount,
      message: `This number already has ${MAX_ACTIVE_REQUESTS} active requests. Close one before posting another.`,
    };
  }

  const hospitalVerified = await isVerifiedHospital(
    value.hospitalName,
    value.district,
  );
  // WhatsApp proves the sender's number at sign-up, so a request sent from the
  // WhatsApp bot is verified without a second code. The web form still needs
  // an OTP.
  const phoneVerified =
    value.source === "WHATSAPP" || (await isPhoneVerified(value.contactPhone));

  const anomalyFlag = activeCount >= 2;
  const created = await createRequestDetailed({
    ...value,
    requesterWaId: options.requesterWaId ?? value.contactPhone,
    hospitalVerified,
    phoneVerified,
    anomalyFlag,
  });

  // A concurrent retry may have won the insert race; in that case the row
  // already exists and alerts were already dispatched by the winner.
  if (value.idempotencyKey && !created.created) {
    return {
      ok: true,
      request: created.request,
      alerts: {
        configured: false,
        matched: 0,
        sent: 0,
        failed: 0,
        telegramSent: 0,
        telegramFailed: 0,
        discordSent: 0,
        discordFailed: 0,
        smsFallbackSent: 0,
      } as AlertDispatchResult,
      idempotent: true,
    };
  }

  const request = created.request;

  // Notify matching donors when a template is approved. A failed alert never
  // blocks the post itself.
  const alerts = await dispatchDonorAlerts(request, options.origin);

  return { ok: true, request, alerts };
}

/**
 * Report that a donor who was alerted for a request did not show up. Records
 * the no-show against the donor's reliability record and re-alerts the next
 * compatible donors for the still-open request.
 */
export async function reportDonorNoShow(
  requestCode: string,
  donorPhone: string,
  origin: string,
): Promise<{ request: BloodRequest; alerts: AlertDispatchResult } | null> {
  const request = await getRequestByCode(requestCode);
  if (!request || request.status !== "ACTIVE") return null;
  // Only a donor who actually offered for this request can be reported as a
  // no-show; otherwise a requester with the close token could damage any
  // donor's reputation and trigger spurious re-alerts.
  const responses = await listDonorResponses(request.id);
  const normalizedDonor = normalizePhone(donorPhone) || donorPhone.trim();
  const offered = responses.some(
    (response) =>
      (normalizePhone(response.phone) || response.phone.trim()) ===
      normalizedDonor,
  );
  if (!offered) return null;
  await recordDonorNoShow(donorPhone);
  const alerts = await dispatchDonorAlerts(request, origin);
  return { request, alerts };
}

export async function recordDonorCheckInAtHospital(
  requestCode: string,
  donorPhone: string,
  status: "AT_HOSPITAL" | "DONATED",
  proofFileName: string | null = null,
): Promise<BloodRequest | null> {
  const request = await getRequestByCode(requestCode);
  if (!request || request.status !== "ACTIVE") return null;
  const ok = await recordDonorCheckIn(
    request.id,
    donorPhone,
    status,
    proofFileName,
  );
  if (!ok) return null;
  if (status === "DONATED") {
    await setRequestOutcomeByDonor(requestCode, donorPhone, "ARRANGED").catch(
      () => undefined,
    );
  }
  return request;
}

export interface BloodBankFallbackResult {
  request: BloodRequest;
  banks: Array<{
    bankId: string;
    bankName: string;
    district: string;
    city: string;
    phone: string;
    bloodGroup: string;
    unitsAvailable: number;
  }>;
}

export async function getBloodBankFallback(
  requestCode: string,
): Promise<BloodBankFallbackResult | null> {
  const request = await getRequestByCode(requestCode);
  if (!request || request.status !== "ACTIVE") return null;
  const matches = await listMatchingBloodBankStock({
    district: request.district,
    bloodGroup: request.bloodGroup,
  });
  if (!request.bankFallbackRecordedAt) {
    for (const match of matches) {
      await recordBloodBankFallback(match.bankId, match.bloodGroup as any).catch(
        () => undefined,
      );
    }
    await markBankFallbackRecorded(request.id).catch(() => undefined);
  }
  return {
    request,
    banks: matches.map((m) => ({
      bankId: m.bankId,
      bankName: m.bankName,
      district: m.district,
      city: m.city,
      phone: m.phone,
      bloodGroup: m.bloodGroup,
      unitsAvailable: m.unitsAvailable,
    })),
  };
}
