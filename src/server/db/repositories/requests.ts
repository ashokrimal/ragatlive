export const REQUEST_TTL_HOURS = 24;

import { Prisma, type BloodRequest as PrismaBloodRequest } from "@/generated/prisma/client";
import type {
  BloodComponent,
  BloodGroup,
  BloodRequest,
  Database,
  RequestSource,
  RequestStatus,
  Urgency,
} from "@/shared/types";
import {
  DEFAULT_FILTERS,
  MAX_PAGE_SIZE,
} from "@/shared/request-filters";
import type { RequestFilters } from "@/shared/request-filters";
import crypto from "node:crypto";
import { getActiveCountryPack } from "@/data/countries";
import { makeId, makeShortCode, normalizePhone } from "@/shared/utils";
import { recordDonorFulfillment } from "./donors";
import {
  DUPLICATE_REQUEST_WINDOW_MS,
  normalizeText,
  type DuplicateCandidate,
} from "@/shared/anti-abuse";
import { ready, iso, mapRequest, type RequestRow } from "../client";
import { getPrisma } from "../prisma";
import { listDonorResponses } from "./alerts";
import { recordNoShowsForRequest } from "./donors";
import { creditRecordedBloodBankForRequest, releaseBankStockReservation } from "./blood-bank-stock";
import { recordRequestStatusChange } from "./request-status-audit";
import { notifyRequesterStatusChange } from "@/server/notifications/request-status";
import {
  memAnonymizeRequestsByContactPhone,
  memClaimRenewalReminders,
  memCountActiveRequestsForPhone,
  memCreateRequestDetailed,
  memExpireStale,
  memFindRecentDuplicateRequest,
  memFindRequestByIdempotencyKey,
  memGetActiveRequestForWaId,
  memGetRequestByCode,
  memGetRequestById,
  memGetRequestsByContactPhone,
  memListEscalationCandidates,
  memListRequests,
  memMarkBankFallbackRecorded,
  memMarkRenewalReminderSent,
  memMarkRequestEscalated,
  memMarkRequestPhoneVerified,
  memReleaseRenewalReminder,
  memRenewRequestByToken,
  memSetRequestOutcome,
  memSetRequestOutcomeByDonor,
  memSetRequestStatus,
  memSubmitDonorFeedback,
  memUpdateRequestManage,
} from "../memory";

const DAY_MS = 86_400_000;

function toRequestRow(row: PrismaBloodRequest): RequestRow {
  return {
    id: row.id,
    short_code: row.shortCode,
    blood_group: row.bloodGroup as BloodGroup,
    component: row.component as BloodComponent,
    units_needed: row.unitsNeeded,
    units_arranged: row.unitsArranged,
    outcome: row.outcome,
    outcome_at: row.outcomeAt,
    urgency: row.urgency as Urgency,
    patient_name: row.patientName,
    hospital_name: row.hospitalName,
    city: row.city,
    district: row.district,
    contact_phone: row.contactPhone,
    country_code: row.countryCode,
    requester_wa_id: row.requesterWaId,
    status: row.status as RequestStatus,
    source: row.source as RequestSource,
    notes: row.notes,
    created_at: row.createdAt,
    fulfilled_at: row.fulfilledAt,
    expires_at: row.expiresAt,
    hospital_verified: row.hospitalVerified,
    phone_verified: row.phoneVerified,
    close_token_hash: row.closeTokenHash,
    renewal_reminder_sent_at: row.renewalReminderSentAt,
    escalated_at: row.escalatedAt,
    bank_fallback_recorded_at: row.bankFallbackRecordedAt,
    fulfilled_bank_id: row.fulfilledBankId,
    fulfilled_bank_group: row.fulfilledBankGroup as BloodGroup | null,
    fulfilled_bank_units: row.fulfilledBankUnits,
    bank_credited_at: row.bankCreditedAt,
    renew_token_hash: row.renewTokenHash,
    renewal_claim_expires_at: row.renewalClaimExpiresAt,
    renewed_at: row.renewedAt,
    reserved_bank_id: row.reservedBankId,
    reserved_bank_group: row.reservedBankGroup as BloodGroup | null,
    reserved_bank_units: row.reservedBankUnits,
    bank_reserved_at: row.bankReservedAt,
    hospital_confirmation_token_hash: row.hospitalConfirmationTokenHash,
    hospital_confirmation_expires_at: row.hospitalConfirmationExpiresAt,
    hospital_confirmed_at: row.hospitalConfirmedAt,
    hospital_confirmed_by_name: row.hospitalConfirmedByName,
    hospital_confirmed_by_role: row.hospitalConfirmedByRole,
    idempotency_key: row.idempotencyKey,
    anomaly_flag: row.anomalyFlag,
  };
}

const byShortCode = (code: string) => ({
  shortCode: { equals: code.trim().toUpperCase(), mode: "insensitive" as const },
});

/** Expire stale ACTIVE requests (24h TTL) in memory. Kept for callers/tests. */
export function expireStaleRequests(db: Database, now = Date.now()): boolean {
  let changed = false;
  for (const request of db.requests) {
    if (request.status === "ACTIVE" && new Date(request.expiresAt).getTime() <= now) {
      request.status = "EXPIRED";
      changed = true;
    }
  }
  return changed;
}

async function expireDueRequests(): Promise<ExpiredRequestInfo[]> {
  const prisma = getPrisma();
  const now = new Date();
  const rows = await prisma.bloodRequest.findMany({
    where: { status: "ACTIVE", expiresAt: { lte: now } },
    select: {
      id: true,
      shortCode: true,
      requesterWaId: true,
      contactPhone: true,
    },
  });
  for (const row of rows) {
    await releaseBankStockReservation(row.shortCode).catch(() => undefined);
  }
  await prisma.bloodRequest
    .updateMany({
      where: { status: "ACTIVE", expiresAt: { lte: now } },
      data: {
        status: "EXPIRED",
        patientName: null,
        notes: null,
        contactPhone: "purged",
        requesterWaId: null,
        hospitalConfirmationTokenHash: null,
        hospitalConfirmationExpiresAt: null,
        hospitalConfirmedAt: null,
        hospitalConfirmedByName: null,
        hospitalConfirmedByRole: null,
        reservedBankId: null,
        reservedBankGroup: null,
        reservedBankUnits: null,
        bankReservedAt: null,
      },
    })
    .catch(() => undefined);
  if (rows.length > 0) {
    await prisma.contactRelay
      .updateMany({
        where: {
          requestId: { in: rows.map((row) => row.id) },
          status: "OPEN",
        },
        data: { status: "CLOSED" },
      })
      .catch(() => undefined);
  }
  for (const row of rows) {
    await releaseBankStockReservation(row.shortCode).catch(() => undefined);
    await recordNoShowsForRequest(row.id).catch(() => undefined);
  }
  return rows.map((row) => ({
    shortCode: row.shortCode,
    requesterWaId: row.requesterWaId,
    contactPhone: row.contactPhone,
  }));
}

/**
 * Prisma filter for each status view. ACTIVE rows are matched against their
 * TTL, so an expired request stops being active the moment its 24 hours are up
 * even if the cron sweep has not stamped it yet — no write on the read path.
 */
function statusWhere(
  status: RequestFilters["status"],
  now: Date,
): Prisma.BloodRequestWhereInput {
  switch (status) {
    case "all":
      return {};
    case "active":
    case "ACTIVE":
      return { status: "ACTIVE", expiresAt: { gt: now } };
    case "fulfilled":
    case "FULFILLED":
      return { status: "FULFILLED" };
    case "expired":
    case "EXPIRED":
      return {
        OR: [
          { status: "EXPIRED" },
          { status: "ACTIVE", expiresAt: { lte: now } },
        ],
      };
    case "cancelled":
    case "CANCELLED":
      return { status: "CANCELLED" };
    case "closed":
      return {
        OR: [
          { status: { not: "ACTIVE" } },
          { expiresAt: { lte: now } },
        ],
      };
    default:
      return { status: String(status) };
  }
}

export interface RequestPage {
  requests: BloodRequest[];
  /** Rows matching the same filters, for the "x of y" count and paging. */
  total: number;
}

/**
 * One page of the board, filtered and paged. The active-first ordering depends
 * on the TTL, so the rows are sorted before the page slice.
 */
export async function listRequests(
  filters: RequestFilters = DEFAULT_FILTERS,
): Promise<RequestPage> {
  if (!(await ready())) return memListRequests(filters);
  const now = new Date();
  const where: Prisma.BloodRequestWhereInput = {
    AND: [
      statusWhere(filters.status, now),
      ...(filters.district ? [{ district: filters.district }] : []),
      ...(filters.bloodGroup ? [{ bloodGroup: filters.bloodGroup }] : []),
      ...(filters.urgency ? [{ urgency: filters.urgency }] : []),
    ],
  };
  const rows = await getPrisma().bloodRequest.findMany({ where });
  const ranked = rows
    .map((row) => ({
      row,
      active: row.status === "ACTIVE" && row.expiresAt > now ? 1 : 0,
      verified: row.phoneVerified ? 1 : 0,
    }))
    .sort(
      (a, b) =>
        b.active - a.active ||
        b.verified - a.verified ||
        b.row.createdAt.getTime() - a.row.createdAt.getTime(),
    );
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, filters.limit));
  const offset = Math.max(0, filters.offset);
  return {
    requests: ranked
      .slice(offset, offset + limit)
      .map(({ row }) => mapRequest(toRequestRow(row))),
    total: ranked.length,
  };
}

export async function getRequestByCode(code: string): Promise<BloodRequest | null> {
  if (!(await ready())) return memGetRequestByCode(code);
  const row = await getPrisma().bloodRequest.findFirst({
    where: byShortCode(code),
  });
  return row ? mapRequest(toRequestRow(row)) : null;
}

export async function getActiveRequestForWaId(
  waId: string,
): Promise<BloodRequest | null> {
  if (!(await ready())) return memGetActiveRequestForWaId(waId);
  const row = await getPrisma().bloodRequest.findFirst({
    where: {
      requesterWaId: waId,
      status: "ACTIVE",
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });
  return row ? mapRequest(toRequestRow(row)) : null;
}

/**
 * Live requests already posted from this number. Counted in SQL so the anti-spam
 * guard on POST no longer loads the whole table.
 */
export async function countActiveRequestsForPhone(phone: string): Promise<number> {
  if (!(await ready())) return memCountActiveRequestsForPhone(phone);
  return getPrisma().bloodRequest.count({
    where: {
      status: "ACTIVE",
      expiresAt: { gt: new Date() },
      OR: [{ contactPhone: phone }, { requesterWaId: phone }],
    },
  });
}

/**
 * The live request a new post would duplicate, if any. Same district, or the
 * same hospital typed a little differently, and the same blood group — so a
 * hospital asking for two groups is not blocked.
 */
export async function findRecentDuplicateRequest(
  candidate: DuplicateCandidate,
  windowMs: number = DUPLICATE_REQUEST_WINDOW_MS,
): Promise<BloodRequest | null> {
  if (!(await ready())) return memFindRecentDuplicateRequest(candidate, windowMs);
  const hospitalKey = normalizeText(candidate.hospitalName);
  const patientName = candidate.patientName?.trim() || null;
  const district = candidate.district.trim();
  const rows = await getPrisma().bloodRequest.findMany({
    where: {
      status: "ACTIVE",
      expiresAt: { gt: new Date() },
      createdAt: {
        gt: new Date(Date.now() - Math.max(1, Math.round(windowMs))),
      },
      bloodGroup: candidate.bloodGroup,
      OR: [
        { contactPhone: candidate.phone },
        { requesterWaId: candidate.phone },
      ],
    },
    orderBy: { createdAt: "desc" },
  });
  for (const row of rows) {
    if (patientName !== null) {
      if (row.patientName !== null) {
        if (
          row.patientName.trim().toLowerCase() !== patientName.toLowerCase()
        ) {
          continue;
        }
      }
    }
    const sameDistrict =
      row.district.trim().toLowerCase() === district.toLowerCase();
    const rowKey = normalizeText(row.hospitalName);
    const similarHospital =
      hospitalKey.length >= 5 &&
      rowKey.length >= 5 &&
      (rowKey.includes(hospitalKey) || hospitalKey.includes(rowKey));
    if (sameDistrict || similarHospital) {
      return mapRequest(toRequestRow(row));
    }
  }
  return null;
}

export async function findRequestByIdempotencyKey(
  key: string,
): Promise<BloodRequest | null> {
  if (!key) return null;
  if (!(await ready())) return memFindRequestByIdempotencyKey(key);
  const row = await getPrisma().bloodRequest.findFirst({
    where: { idempotencyKey: key },
  });
  return row ? mapRequest(toRequestRow(row)) : null;
}

export interface CreateRequestInput {
  bloodGroup: BloodGroup;
  component?: BloodComponent;
  unitsNeeded?: number;
  urgency?: Urgency;
  patientName?: string | null;
  hospitalName: string;
  city: string;
  district: string;
  contactPhone: string;
  requesterWaId?: string | null;
  source?: RequestSource;
  notes?: string | null;
  hospitalVerified?: boolean;
  phoneVerified?: boolean;
  countryCode?: string;
  idempotencyKey?: string | null;
  anomalyFlag?: boolean;
}

export async function createRequestDetailed(
  input: CreateRequestInput,
): Promise<{ request: BloodRequest; created: boolean }> {
  if (!(await ready())) return memCreateRequestDetailed(input);
  const prisma = getPrisma();
  const taken = await prisma.bloodRequest.findMany({
    select: { shortCode: true },
  });
  const codes = new Set(taken.map((row) => row.shortCode));
  const now = new Date();
  const unitsNeeded = Math.min(10, Math.max(1, Math.round(input.unitsNeeded ?? 1)));

  // Issue a secret close token. Only its hash is stored; the raw token is
  // returned to the caller so it can be placed in the share link.
  const closeToken = crypto.randomBytes(32).toString("hex");
  const closeTokenHash = crypto
    .createHash("sha256")
    .update(closeToken)
    .digest("hex");

  for (let attempt = 0; attempt < 5; attempt++) {
    const shortCode = makeShortCode(codes);
    try {
      const row = await prisma.bloodRequest.create({
        data: {
          id: makeId(),
          shortCode,
          bloodGroup: input.bloodGroup,
          unitsNeeded,
          urgency: input.urgency ?? "URGENT",
          patientName: input.patientName?.trim() || null,
          hospitalName: input.hospitalName.trim(),
          city: input.city.trim(),
          district: input.district.trim(),
          contactPhone: input.contactPhone,
          requesterWaId: input.requesterWaId ?? input.contactPhone,
          status: "ACTIVE",
          source: input.source ?? "WEB",
          notes: input.notes?.trim() || null,
          createdAt: now,
          fulfilledAt: null,
          expiresAt: new Date(now.getTime() + REQUEST_TTL_HOURS * 3600_000),
          hospitalVerified: input.hospitalVerified ?? false,
          phoneVerified: input.phoneVerified ?? false,
          component: input.component ?? "WHOLE_BLOOD",
          closeTokenHash,
          countryCode: input.countryCode ?? getActiveCountryPack().code,
          idempotencyKey: input.idempotencyKey ?? null,
          anomalyFlag: input.anomalyFlag ?? false,
        },
      });
      const created = mapRequest(toRequestRow(row));
      created.closeToken = closeToken;
      return { request: created, created: true };
    } catch (error) {
      // P2002 = unique constraint. On the short code: draw another one.
      // On the idempotency key: a concurrent retry already created it;
      // return that request instead of failing.
      if ((error as { code?: string }).code === "P2002") {
        if (input.idempotencyKey) {
          const existing = await findRequestByIdempotencyKey(input.idempotencyKey);
          if (existing) return { request: existing, created: false };
        }
        codes.add(shortCode);
        continue;
      }
      throw error;
    }
  }

  throw new Error("Could not allocate a unique short code; please retry.");
}

export async function createRequest(
  input: CreateRequestInput,
): Promise<BloodRequest> {
  const { request } = await createRequestDetailed(input);
  return request;
}

export async function updateRequestManage(
  code: string,
  patch: { unitsNeeded?: number; unitsArranged?: number; extendHours?: number },
): Promise<BloodRequest | null> {
  if (!(await ready())) return memUpdateRequestManage(code, patch);
  const prisma = getPrisma();
  const normalized = code.trim().toUpperCase();
  const hasSets =
    typeof patch.unitsNeeded === "number" ||
    typeof patch.unitsArranged === "number" ||
    Boolean(patch.extendHours && patch.extendHours > 0);
  if (!hasSets) {
    const row = await prisma.bloodRequest.findFirst({
      where: byShortCode(normalized),
    });
    return row ? mapRequest(toRequestRow(row)) : null;
  }
  const existing = await prisma.bloodRequest.findFirst({
    where: { ...byShortCode(normalized), status: "ACTIVE" },
  });
  if (!existing) return null;
  const data: Prisma.BloodRequestUpdateInput = {};
  if (typeof patch.unitsNeeded === "number") {
    data.unitsNeeded = Math.min(10, Math.max(1, Math.round(patch.unitsNeeded)));
  }
  if (typeof patch.unitsArranged === "number") {
    // PostgreSQL SET expressions all see the old row, so clamp to the old value.
    data.unitsArranged = Math.max(
      0,
      Math.min(
        existing.unitsNeeded,
        Math.round(patch.unitsArranged),
      ),
    );
  }
  if (patch.extendHours && patch.extendHours > 0) {
    data.expiresAt = new Date(
      Math.max(existing.expiresAt.getTime(), Date.now()) +
        patch.extendHours * 3600_000,
    );
  }
  const row = await prisma.bloodRequest.update({
    where: { id: existing.id },
    data,
  });
  return mapRequest(toRequestRow(row));
}

/**
 * Stamp an active request as having a verified contact phone. The caller must
 * first confirm the phone with the OTP API, so this only records the result.
 */
export async function markRequestPhoneVerified(
  code: string,
): Promise<BloodRequest | null> {
  if (!(await ready())) return memMarkRequestPhoneVerified(code);
  const prisma = getPrisma();
  const existing = await prisma.bloodRequest.findFirst({
    where: { ...byShortCode(code), status: "ACTIVE" },
    select: { id: true },
  });
  if (!existing) return null;
  const row = await prisma.bloodRequest.update({
    where: { id: existing.id },
    data: { phoneVerified: true },
  });
  return mapRequest(toRequestRow(row));
}

async function creditBankForOutcome(request: BloodRequest): Promise<void> {
  await creditRecordedBloodBankForRequest(request.shortCode).catch(
    () => undefined,
  );
}

function normalizeOutcome(value: unknown): "ARRANGED" | "NOT_ARRANGED" | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "boolean") return value ? "ARRANGED" : "NOT_ARRANGED";
  if (typeof value === "number") return value > 0 ? "ARRANGED" : "NOT_ARRANGED";
  const v = String(value).trim().toUpperCase().replace(/\s+/g, "_");
  if (["ARRANGED", "FULFILLED", "YES", "TRUE", "1", "DONE"].includes(v)) return "ARRANGED";
  if (["NOT_ARRANGED", "NOT-ARRANGED", "CANCELLED", "NO", "FALSE", "0", "FAILED"].includes(v)) return "NOT_ARRANGED";
  return null;
}

export async function setRequestOutcome(
  code: string,
  outcome: unknown,
): Promise<BloodRequest | null> {
  const value = normalizeOutcome(outcome);
  if (!value) return null;
  const existing = await getRequestByCode(code);
  if (!(await ready())) {
    const updated = memSetRequestOutcome(code, value);
    if (
      updated &&
      value === "ARRANGED" &&
      existing?.outcome !== "ARRANGED" &&
      existing?.status !== "FULFILLED"
    ) {
      await creditBankForOutcome(updated);
    }
    return updated;
  }
  const prisma = getPrisma();
  const found = await prisma.bloodRequest.findFirst({
    where: byShortCode(code),
    select: { id: true },
  });
  if (!found) return null;
  const row = await prisma.bloodRequest.update({
    where: { id: found.id },
    data: { outcome: value, outcomeAt: new Date() },
  });
  if (value === "ARRANGED" && existing?.outcome !== "ARRANGED") {
    const offerRows = await prisma.donorAlert.findMany({
      where: { requestId: row.id, donorResponse: "OFFERED" },
      distinct: ["phone"],
      select: { phone: true },
    });
    for (const offer of offerRows) {
      await recordDonorFulfillment(offer.phone).catch(() => undefined);
    }
  }
  const updated = mapRequest(toRequestRow(row));
  if (
    value === "ARRANGED" &&
    existing?.outcome !== "ARRANGED" &&
    existing?.status !== "FULFILLED"
  ) {
    await creditBankForOutcome(updated);
  }
  return updated;
}

export const markRequestOutcome = setRequestOutcome;
export const recordRequestOutcome = setRequestOutcome;
export const updateRequestOutcome = setRequestOutcome;

export async function markRequestArranged(
  code: string,
  arranged: boolean | number | string = true,
): Promise<BloodRequest | null> {
  return setRequestOutcome(code, arranged ? "ARRANGED" : "NOT_ARRANGED");
}

export async function setRequestOutcomeByDonor(
  code: string,
  donorPhone: string,
  outcome: unknown,
): Promise<BloodRequest | null> {
  const value = normalizeOutcome(outcome);
  if (!value) return null;
  const found = await getRequestByCode(code);
  if (!(await ready())) {
    const updated = memSetRequestOutcomeByDonor(code, donorPhone, value);
    if (
      updated &&
      value === "ARRANGED" &&
      found?.outcome !== "ARRANGED" &&
      found?.status !== "FULFILLED"
    ) {
      await creditBankForOutcome(updated);
    }
    return updated;
  }
  if (!found) return null;
  const responses = await listDonorResponses(found.id);
  const normalizedDonor = normalizePhone(donorPhone) || donorPhone.trim();
  const responded = responses.some(
    (response) => (normalizePhone(response.phone) || response.phone.trim()) === normalizedDonor,
  );
  if (!responded) return null;
  const prisma = getPrisma();
  const target = await prisma.bloodRequest.findFirst({
    where: byShortCode(code),
    select: { id: true },
  });
  if (!target) return null;
  const row = await prisma.bloodRequest.update({
    where: { id: target.id },
    data: { outcome: value, outcomeAt: new Date() },
  });
  if (value === "ARRANGED" && found.outcome !== "ARRANGED") {
    await recordDonorFulfillment(donorPhone).catch(() => undefined);
  }
  const updated = mapRequest(toRequestRow(row));
  if (
    value === "ARRANGED" &&
    found.outcome !== "ARRANGED" &&
    found.status !== "FULFILLED"
  ) {
    await creditBankForOutcome(updated);
  }
  return updated;
}

export const markRequestOutcomeByDonor = setRequestOutcomeByDonor;
export const recordRequestOutcomeByDonor = setRequestOutcomeByDonor;

export async function listEscalationCandidates(
  now = Date.now(),
): Promise<BloodRequest[]> {
  if (!(await ready())) return memListEscalationCandidates(now);
  const prisma = getPrisma();
  const rows = await prisma.bloodRequest.findMany({
    where: {
      status: "ACTIVE",
      escalatedAt: null,
      OR: [
        {
          urgency: "CRITICAL",
          createdAt: { lte: new Date(now - 20 * 60_000) },
        },
        {
          urgency: { not: "CRITICAL" },
          createdAt: { lte: new Date(now - 60 * 60_000) },
        },
      ],
    },
    orderBy: { createdAt: "asc" },
  });
  if (rows.length === 0) return [];
  const offers = await prisma.donorOffer.findMany({
    where: { requestId: { in: rows.map((row) => row.id) } },
    distinct: ["requestId"],
    select: { requestId: true },
  });
  const withOffers = new Set(offers.map((row) => row.requestId));
  return rows
    .filter((row) => !withOffers.has(row.id))
    .map((row) => mapRequest(toRequestRow(row)));
}

export async function markRequestEscalated(
  id: string,
): Promise<BloodRequest | null> {
  if (!(await ready())) return memMarkRequestEscalated(id);
  const prisma = getPrisma();
  const existing = await prisma.bloodRequest.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) return null;
  const row = await prisma.bloodRequest.update({
    where: { id },
    data: { escalatedAt: new Date() },
  });
  return mapRequest(toRequestRow(row));
}

export async function markBankFallbackRecorded(
  id: string,
): Promise<BloodRequest | null> {
  if (!(await ready())) return memMarkBankFallbackRecorded(id);
  const prisma = getPrisma();
  const existing = await prisma.bloodRequest.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) return null;
  const row = await prisma.bloodRequest.update({
    where: { id },
    data: { bankFallbackRecordedAt: new Date() },
  });
  return mapRequest(toRequestRow(row));
}

export async function setRequestStatus(
  code: string,
  status: RequestStatus,
  actor: string | null = null,
): Promise<BloodRequest | null> {
  const existing = await getRequestByCode(code);
  if (!(await ready())) {
    const updated = memSetRequestStatus(code, status, actor);
    if (
      updated &&
      status === "FULFILLED" &&
      existing?.status === "ACTIVE" &&
      existing.outcome !== "ARRANGED"
    ) {
      await creditBankForOutcome(updated);
    }
    if (updated && status !== "ACTIVE" && existing?.status === "ACTIVE") {
      await notifyRequesterStatusChange(existing, status).catch(() => undefined);
    }
    return updated;
  }
  if (status !== "ACTIVE") {
    await releaseBankStockReservation(code).catch(() => undefined);
  }
  const prisma = getPrisma();
  const found = await prisma.bloodRequest.findFirst({
    where: byShortCode(code),
    select: { id: true },
  });
  if (!found) return null;
  const data: Prisma.BloodRequestUpdateInput = {
    status,
    fulfilledAt: status === "FULFILLED" ? new Date() : null,
  };
  if (status !== "ACTIVE") {
    data.patientName = null;
    data.notes = null;
    data.contactPhone = "purged";
    data.requesterWaId = null;
    data.hospitalConfirmationTokenHash = null;
    data.hospitalConfirmationExpiresAt = null;
    data.hospitalConfirmedAt = null;
    data.hospitalConfirmedByName = null;
    data.hospitalConfirmedByRole = null;
    data.reservedBankId = null;
    data.reservedBankGroup = null;
    data.reservedBankUnits = null;
    data.bankReservedAt = null;
  }
  const row = await prisma.bloodRequest.update({
    where: { id: found.id },
    data,
  });
  if (status !== "ACTIVE") {
    await prisma.contactRelay
      .updateMany({
        where: { requestId: row.id, status: "OPEN" },
        data: { status: "CLOSED" },
      })
      .catch(() => undefined);
    if (
      (status === "EXPIRED" || status === "CANCELLED") &&
      existing?.status === "ACTIVE"
    ) {
      await recordNoShowsForRequest(row.id).catch(() => undefined);
    }
  }
  const updated = mapRequest(toRequestRow(row));
  if (existing?.status && existing.status !== status) {
    await recordRequestStatusChange({
      shortCode: updated.shortCode,
      requestId: updated.id,
      fromStatus: existing.status,
      toStatus: status,
      actor,
    }).catch(() => undefined);
  }
  if (
    status === "FULFILLED" &&
    existing?.status === "ACTIVE" &&
    existing.outcome !== "ARRANGED"
  ) {
    await creditBankForOutcome(updated);
  }
  if (status !== "ACTIVE" && existing?.status === "ACTIVE") {
    await notifyRequesterStatusChange(existing, status).catch(() => undefined);
  }
  return updated;
}

export interface ExpiredRequestInfo {
  shortCode: string;
  requesterWaId: string | null;
  contactPhone: string;
}

export async function expireStale(): Promise<ExpiredRequestInfo[]> {
  if (!(await ready())) return memExpireStale();
  return expireDueRequests();
}

export interface RenewalReminder {
  id: string;
  shortCode: string;
  requesterWaId: string | null;
  contactPhone: string;
  expiresAt: string;
  /** Raw one-time token for the renew link. Never stored. */
  token: string;
}

/**
 * Claim the requests that expire in the next two hours and have not had a
 * reminder. The row gets a ten-minute lease, not a sent flag: a failed or
 * crashed send releases the lease and the next sweep tries again. The sent
 * flag is written only after the transport accepts the message.
 */
export async function claimRenewalReminders(
  limit = 50,
  now = Date.now(),
  channels: { whatsapp?: boolean; telegram?: boolean } = {},
): Promise<RenewalReminder[]> {
  if (!(await ready())) return memClaimRenewalReminders(limit, now, channels);
  void now;
  const prisma = getPrisma();
  const allowWhatsApp = channels.whatsapp ?? true;
  const allowTelegram = channels.telegram ?? true;
  const channelConditions: Prisma.BloodRequestWhereInput[] = [];
  if (allowWhatsApp) {
    channelConditions.push({
      OR: [
        { requesterWaId: null },
        { requesterWaId: { not: { startsWith: "tg:" } } },
      ],
    });
  }
  if (allowTelegram) {
    channelConditions.push({ requesterWaId: { startsWith: "tg:" } });
  }
  if (channelConditions.length === 0) return [];
  const current = new Date();
  const soon = new Date(current.getTime() + 2 * 3600_000);
  const rows = await prisma.bloodRequest.findMany({
    where: {
      status: "ACTIVE",
      expiresAt: { gt: current, lte: soon },
      renewalReminderSentAt: null,
      OR: [
        { renewalClaimExpiresAt: null },
        { renewalClaimExpiresAt: { lt: current } },
      ],
      AND: [{ OR: channelConditions }],
    },
    orderBy: { expiresAt: "asc" },
    take: Math.min(200, Math.max(1, limit)),
    select: {
      id: true,
      shortCode: true,
      requesterWaId: true,
      contactPhone: true,
      expiresAt: true,
    },
  });
  const claimed: RenewalReminder[] = [];
  for (const row of rows) {
    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const leaseNow = new Date();
    const updated = await prisma.bloodRequest.updateMany({
      where: {
        id: row.id,
        status: "ACTIVE",
        renewalReminderSentAt: null,
        OR: [
          { renewalClaimExpiresAt: null },
          { renewalClaimExpiresAt: { lt: leaseNow } },
        ],
      },
      data: {
        renewalClaimExpiresAt: new Date(leaseNow.getTime() + 10 * 60_000),
        renewTokenHash: tokenHash,
      },
    });
    if (updated.count !== 1) continue;
    claimed.push({
      id: row.id,
      shortCode: row.shortCode,
      requesterWaId: row.requesterWaId,
      contactPhone: row.contactPhone,
      expiresAt: iso(row.expiresAt),
      token,
    });
  }
  return claimed;
}

/** Record success only after the transport accepted the message. */
export async function markRenewalReminderSent(
  id: string,
  token: string,
): Promise<boolean> {
  if (!(await ready())) return memMarkRenewalReminderSent(id, token);
  const tokenHash = crypto.createHash("sha256").update(token.trim()).digest("hex");
  const updated = await getPrisma().bloodRequest.updateMany({
    where: {
      id,
      renewTokenHash: tokenHash,
      renewalReminderSentAt: null,
    },
    data: { renewalReminderSentAt: new Date(), renewalClaimExpiresAt: null },
  });
  return updated.count === 1;
}

/** Release a failed claim so the next sweep can retry it. */
export async function releaseRenewalReminder(
  id: string,
  token: string,
): Promise<void> {
  if (!(await ready())) {
    memReleaseRenewalReminder(id, token);
    return;
  }
  const tokenHash = crypto.createHash("sha256").update(token.trim()).digest("hex");
  await getPrisma()
    .bloodRequest.updateMany({
      where: {
        id,
        renewTokenHash: tokenHash,
        renewalReminderSentAt: null,
      },
      data: { renewalClaimExpiresAt: null, renewTokenHash: null },
    })
    .catch(() => undefined);
}

/**
 * Extend one active request by 24 hours using its one-time renew token. The
 * hash is cleared in the same update, so a link works once and only once.
 */
export async function renewRequestByToken(
  code: string,
  token: string,
): Promise<BloodRequest | null> {
  if (!(await ready())) return memRenewRequestByToken(code, token);
  const trimmed = token.trim();
  if (!trimmed) return null;
  const tokenHash = crypto.createHash("sha256").update(trimmed).digest("hex");
  const prisma = getPrisma();
  const existing = await prisma.bloodRequest.findFirst({
    where: {
      ...byShortCode(code),
      status: "ACTIVE",
      renewTokenHash: tokenHash,
    },
  });
  if (!existing) return null;
  const row = await prisma.bloodRequest.update({
    where: { id: existing.id },
    data: {
      expiresAt: new Date(
        Math.max(existing.expiresAt.getTime(), Date.now()) + 24 * 3600_000,
      ),
      renewTokenHash: null,
      renewedAt: new Date(),
    },
  });
  return mapRequest(toRequestRow(row));
}

/** Health-check probe: one round trip that also creates the schema if needed. */
export async function getRequestById(id: string): Promise<BloodRequest | null> {
  if (!(await ready())) return memGetRequestById(id);
  const row = await getPrisma().bloodRequest.findUnique({ where: { id } });
  return row ? mapRequest(toRequestRow(row)) : null;
}

export async function getRequestsByContactPhone(
  phone: string,
): Promise<BloodRequest[]> {
  if (!(await ready())) return memGetRequestsByContactPhone(phone);
  const rows = await getPrisma().bloodRequest.findMany({
    where: { contactPhone: phone },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((row) => mapRequest(toRequestRow(row)));
}

export async function anonymizeRequestsByContactPhone(
  phone: string,
): Promise<number> {
  if (!(await ready())) return memAnonymizeRequestsByContactPhone(phone);
  const prisma = getPrisma();
  return prisma.$transaction(async (tx) => {
    const active = await tx.bloodRequest.updateMany({
      where: { contactPhone: phone, status: "ACTIVE" },
      data: {
        contactPhone: "purged",
        requesterWaId: null,
        patientName: null,
        notes: null,
        status: "CANCELLED",
      },
    });
    const others = await tx.bloodRequest.updateMany({
      where: { contactPhone: phone, status: { not: "ACTIVE" } },
      data: {
        contactPhone: "purged",
        requesterWaId: null,
        patientName: null,
        notes: null,
      },
    });
    return active.count + others.count;
  });
}

export async function submitDonorFeedback(
  requestId: string,
  donorPhone: string,
  helpful: boolean,
): Promise<"saved" | "duplicate" | "error"> {
  const normalized = normalizePhone(donorPhone) ?? donorPhone.trim();
  if (!(await ready())) {
    return memSubmitDonorFeedback(requestId, normalized, helpful);
  }
  const prisma = getPrisma();
  try {
    await prisma.donorFeedback.create({
      data: {
        id: makeId(),
        requestId,
        donorPhone: normalized,
        helpful,
      },
    });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") return "duplicate";
    return "error";
  }
  if (helpful) {
    await prisma.donor
      .updateMany({
        where: { OR: [{ phone: normalized }, { waId: normalized }] },
        data: { helpfulCount: { increment: 1 } },
      })
      .catch(() => undefined);
  }
  return "saved";
}

export async function listDonorFeedback(
  requestId: string,
): Promise<Array<{ donorPhone: string; helpful: boolean; createdAt: string }>> {
  if (!(await ready())) {
    return (globalThis as unknown as { __ragatLiveMemoryDb?: { donorFeedback: Array<{ requestId: string; donorPhone: string; helpful: boolean; createdAt: string }> } })
      .__ragatLiveMemoryDb?.donorFeedback.filter((f) => f.requestId === requestId)
      .map((f) => ({
        donorPhone: f.donorPhone,
        helpful: f.helpful,
        createdAt: f.createdAt,
      })) ?? [];
  }
  const rows = await getPrisma().donorFeedback.findMany({
    where: { requestId },
    select: { donorPhone: true, helpful: true, createdAt: true },
  });
  return rows.map((r) => ({
    donorPhone: r.donorPhone,
    helpful: r.helpful,
    createdAt: r.createdAt.toISOString(),
  }));
}
