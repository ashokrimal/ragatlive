export const REQUEST_TTL_HOURS = 24;

import { COMPATIBLE_DONORS as COMPATIBLE_GROUPS } from "@/shared/blood-logic";
import type {
  BloodComponent,
  BloodGroup,
  BloodRequest,
  Database,
  Donor,
  MessageLog,
  RequestSource,
  RequestStatus,
  Urgency,
  WhatsAppSession,
} from "@/shared/types";
import {
  DEFAULT_FILTERS,
  MAX_PAGE_SIZE,
  resolveRequestStatus,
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
import {
  getPool,
  ready,
  iso,
  mapRequest,
  mapDonor,
  type RequestRow,
  type DonorRow,
  type SessionRow,
  type MessageRow,
} from "../client";
import { listDonorResponses } from "./alerts";
import { recordNoShowsForRequest } from "./donors";
import { creditRecordedBloodBankForRequest, releaseBankStockReservation } from "./blood-bank-stock";
import { recordRequestStatusChange } from "./request-status-audit";
import { notifyRequesterStatusChange } from "@/server/notifications/request-status";
import {
  memCancelForAbuse,
  memClaimDonorAlerts,
  memClaimDonorEmailAlerts,
  memClaimRenewalReminders,
  memClaimWhatsAppMessage,
  memClearSession,
  memCountAbuseReports,
  memCountActiveRequestsForPhone,
  memCountDonorResponses,
  memCreateRequest,
  memCreateRequestDetailed,
  memExpireStale,
  memFindRecentDuplicateRequest,
  memFindRequestByIdempotencyKey,
  memGetActiveRequestForWaId,
  memGetAlertDeliverySummary,
  memGetDonorAlertByMessageId,
  memGetDonorByPhone,
  memGetEmailAlertDeliverySummary,
  memGetFulfilledTrend,
  memGetLatestActiveAlertForDonor,
  memGetRequestByCode,
  memGetRequestById,
  memGetRequestsByContactPhone,
  memAnonymizeRequestsByContactPhone,
  memGetSession,
  memGetStats,
  memListAbuseReports,
  memListAlertCandidates,
  memListDonorResponses,
  memListEscalationCandidates,
  memListDonors,
  memListEmailAlertCandidates,
  memListFailedDonorAlerts,
  memListRequests,
  memListRetryableDonorAlerts,
  memLogMessage,
  memMarkDonorAlert,
  memMarkDonorDonated,
  memMarkDonorEmailAlert,
  memMarkRequestEscalated,
  memMarkBankFallbackRecorded,
  memMarkRequestPhoneVerified,
  memMarkRenewalReminderSent,
  memOptOutDonorEmail,
  memRecordAbuseReport,
  memRecordDonorFulfillment,
  memSubmitDonorFeedback,
  memRecordDonorResponse,
  memRecordWhatsAppDelivery,
  memRegisterDonor,
  memReleaseRenewalReminder,
  memRenewRequestByToken,
  memSaveSession,
  memSetDonorAvailability,
  memSetRequestStatus,
  memSetRequestOutcome,
  memSetRequestOutcomeByDonor,
  memMarkRequestOutcome,
  memRecordRequestOutcome,
  memUpdateRequestOutcome,
  memUpdateRequestManage,
  memUpdateDonorAlertPreferences,
} from "../memory";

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
  const { rows } = await getPool().query<{
    id: string;
    short_code: string;
    requester_wa_id: string | null;
    contact_phone: string;
  }>(
    `SELECT id, short_code, requester_wa_id, contact_phone
       FROM blood_requests
      WHERE status = 'ACTIVE'
        AND expires_at <= now()`,
  );
  for (const row of rows) {
    await releaseBankStockReservation(row.short_code).catch(() => undefined);
  }
  await getPool()
    .query(
      `UPDATE blood_requests
          SET status = 'EXPIRED',
              patient_name = NULL,
              notes = NULL,
              contact_phone = 'purged',
              requester_wa_id = NULL,
              hospital_confirmation_token_hash = NULL,
              hospital_confirmation_expires_at = NULL,
              hospital_confirmed_at = NULL,
              hospital_confirmed_by_name = NULL,
              hospital_confirmed_by_role = NULL,
              reserved_bank_id = NULL,
              reserved_bank_group = NULL,
              reserved_bank_units = NULL,
              bank_reserved_at = NULL
        WHERE status = 'ACTIVE'
          AND expires_at <= now()`,
    )
    .catch(() => undefined);
  await getPool()
    .query(
      `UPDATE contact_relays
          SET status = 'CLOSED'
        WHERE request_id IN (
              SELECT id FROM blood_requests
               WHERE status = 'EXPIRED'
            )
          AND status = 'OPEN'`,
    )
    .catch(() => undefined);
  for (const row of rows) {
    await releaseBankStockReservation(row.short_code).catch(() => undefined);
    await recordNoShowsForRequest(row.id).catch(() => undefined);
  }
  return rows.map((row) => ({
    shortCode: row.short_code,
    requesterWaId: row.requester_wa_id,
    contactPhone: row.contact_phone,
  }));
}

/**
 * SQL predicate for each status view. ACTIVE rows are matched against their
 * TTL, so an expired request stops being active the moment its 24 hours are up
 * even if the cron sweep has not stamped it yet — no write on the read path.
 */
function statusPredicate(status: RequestFilters["status"]): string {
  switch (status) {
    case "all":
      return "TRUE";
    case "active":
    case "ACTIVE":
      return "(status = 'ACTIVE' AND expires_at > now())";
    case "fulfilled":
    case "FULFILLED":
      return "status = 'FULFILLED'";
    case "expired":
    case "EXPIRED":
      return "(status = 'EXPIRED' OR (status = 'ACTIVE' AND expires_at <= now()))";
    case "closed":
      return "(status <> 'ACTIVE' OR expires_at <= now())";
    default:
      // CANCELLED: a whitelisted literal, never caller text.
      return `status = '${status}'`;
  }
}

export interface RequestPage {
  requests: BloodRequest[];
  /** Rows matching the same filters, for the "x of y" count and paging. */
  total: number;
}

/**
 * One page of the board, filtered and paged in SQL. `count(*) OVER ()` returns
 * the filtered total in the same round trip, so the client can say "x of y"
 * and ask for the next page without a second query.
 */
export async function listRequests(
  filters: RequestFilters = DEFAULT_FILTERS,
): Promise<RequestPage> {
  if (!(await ready())) return memListRequests(filters);

  const conditions = [statusPredicate(filters.status)];
  const values: unknown[] = [];

  if (filters.district) {
    values.push(filters.district);
    conditions.push(`district = $${values.length}`);
  }
  if (filters.bloodGroup) {
    values.push(filters.bloodGroup);
    conditions.push(`blood_group = $${values.length}`);
  }
  if (filters.urgency) {
    values.push(filters.urgency);
    conditions.push(`urgency = $${values.length}`);
  }

  // Clamp again here: this is where the SQL LIMIT is decided, whatever the
  // caller passed (the query-string parser already normalises the URL).
  values.push(Math.min(MAX_PAGE_SIZE, Math.max(1, filters.limit)));
  const limitParam = `$${values.length}`;
  values.push(Math.max(0, filters.offset));
  const offsetParam = `$${values.length}`;

  const { rows } = await getPool().query<RequestRow>(
    `SELECT blood_requests.*, count(*) OVER () AS total_count
       FROM blood_requests
      WHERE ${conditions.join(" AND ")}
      ORDER BY (status = 'ACTIVE' AND expires_at > now()) DESC,
               phone_verified DESC,
               created_at DESC
      LIMIT ${limitParam} OFFSET ${offsetParam}`,
    values,
  );

  return {
    requests: rows.map(mapRequest),
    total: Number(rows[0]?.total_count ?? 0),
  };
}

export async function getRequestByCode(code: string): Promise<BloodRequest | null> {
  if (!(await ready())) return memGetRequestByCode(code);
  const normalized = code.trim().toUpperCase();
  const { rows } = await getPool().query<RequestRow>(
    `SELECT * FROM blood_requests WHERE upper(short_code) = $1 LIMIT 1`,
    [normalized],
  );
  return rows[0] ? mapRequest(rows[0]) : null;
}

export async function getActiveRequestForWaId(
  waId: string,
): Promise<BloodRequest | null> {
  if (!(await ready())) return memGetActiveRequestForWaId(waId);
  const { rows } = await getPool().query<RequestRow>(
    `SELECT * FROM blood_requests
      WHERE requester_wa_id = $1
        AND status = 'ACTIVE'
        AND expires_at > now()
      ORDER BY created_at DESC
      LIMIT 1`,
    [waId],
  );
  return rows[0] ? mapRequest(rows[0]) : null;
}

/**
 * Live requests already posted from this number. Counted in SQL so the anti-spam
 * guard on POST no longer loads the whole table.
 */
export async function countActiveRequestsForPhone(phone: string): Promise<number> {
  if (!(await ready())) return memCountActiveRequestsForPhone(phone);
  const { rows } = await getPool().query<{ count: string }>(
    `SELECT count(*)::text AS count
       FROM blood_requests
      WHERE status = 'ACTIVE'
        AND expires_at > now()
        AND (contact_phone = $1 OR requester_wa_id = $1)`,
    [phone],
  );
  return Number(rows[0]?.count ?? 0);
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
  const { rows } = await getPool().query<RequestRow>(
    `SELECT *
       FROM (
         SELECT *,
                btrim(regexp_replace(lower(hospital_name), '[^a-z0-9]+', ' ', 'g')) AS hospital_key
           FROM blood_requests
          WHERE status = 'ACTIVE'
            AND expires_at > now()
            AND created_at > now() - ($4::int * interval '1 millisecond')
            AND blood_group = $2
            AND (contact_phone = $1 OR requester_wa_id = $1)
            AND ($6::text IS NULL OR patient_name IS NULL
                 OR lower(btrim(patient_name)) = lower(btrim($6::text)))
       ) candidates
      WHERE lower(district) = lower($3)
         OR (
           length($5) >= 5
           AND length(hospital_key) >= 5
           AND (hospital_key LIKE '%' || $5 || '%' OR $5 LIKE '%' || hospital_key || '%')
         )
      ORDER BY created_at DESC
      LIMIT 1`,
    [
      candidate.phone,
      candidate.bloodGroup,
      candidate.district.trim(),
      Math.max(1, Math.round(windowMs)),
      hospitalKey,
      candidate.patientName?.trim() || null,
    ],
  );
  return rows[0] ? mapRequest(rows[0]) : null;
}

export async function findRequestByIdempotencyKey(
  key: string,
): Promise<BloodRequest | null> {
  if (!key) return null;
  if (!(await ready())) return memFindRequestByIdempotencyKey(key);
  const { rows } = await getPool().query<RequestRow>(
    `SELECT * FROM blood_requests WHERE idempotency_key = $1 LIMIT 1`,
    [key],
  );
  return rows[0] ? mapRequest(rows[0]) : null;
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
  const pool = getPool();
  const taken = await pool.query<{ short_code: string }>(
    `SELECT short_code FROM blood_requests`,
  );
  const codes = new Set(taken.rows.map((row) => row.short_code));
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
      const { rows } = await pool.query<RequestRow>(
        `INSERT INTO blood_requests (
           id, short_code, blood_group, units_needed, urgency, patient_name,
           hospital_name, city, district, contact_phone, requester_wa_id,
           status, source, notes, created_at, fulfilled_at, expires_at,
           hospital_verified, phone_verified, component, close_token_hash, country_code,
           idempotency_key, anomaly_flag
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'ACTIVE',$12,$13,$14,NULL,$15,$16,$17,$18,$19,$20,$21,$22)
         RETURNING *`,
        [
          makeId(),
          shortCode,
          input.bloodGroup,
          unitsNeeded,
          input.urgency ?? "URGENT",
          input.patientName?.trim() || null,
          input.hospitalName.trim(),
          input.city.trim(),
          input.district.trim(),
          input.contactPhone,
          input.requesterWaId ?? input.contactPhone,
          input.source ?? "WEB",
                     input.notes?.trim() || null,
           now.toISOString(),
           new Date(now.getTime() + REQUEST_TTL_HOURS * 3600_000).toISOString(),
           input.hospitalVerified ?? false,
           input.phoneVerified ?? false,
           input.component ?? "WHOLE_BLOOD",
           closeTokenHash,
           input.countryCode ?? getActiveCountryPack().code,
           input.idempotencyKey ?? null,
           input.anomalyFlag ?? false,
         ],
      );
      const created = mapRequest(rows[0]);
      created.closeToken = closeToken;
      return { request: created, created: true };
    } catch (error) {
      // 23505 = unique_violation. On the short code: draw another one.
      // On the idempotency key: a concurrent retry already created it;
      // return that request instead of failing.
      if ((error as { code?: string }).code === "23505") {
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
  const sets: string[] = [];
  const params: unknown[] = [code.trim().toUpperCase()];
  if (typeof patch.unitsNeeded === "number") {
    params.push(Math.min(10, Math.max(1, Math.round(patch.unitsNeeded))));
    sets.push(`units_needed = $${params.length}`);
  }
  if (typeof patch.unitsArranged === "number") {
    params.push(Math.max(0, Math.round(patch.unitsArranged)));
    sets.push(
      `units_arranged = LEAST(units_needed, $${params.length}::int)`,
    );
  }
  if (patch.extendHours && patch.extendHours > 0) {
    sets.push(`expires_at = GREATEST(expires_at, now()) + interval '${patch.extendHours} hours'`);
  }
  if (sets.length === 0) {
    const { rows } = await getPool().query<RequestRow>(
      `SELECT * FROM blood_requests WHERE upper(short_code) = $1`,
      [code.trim().toUpperCase()],
    );
    return rows[0] ? mapRequest(rows[0]) : null;
  }
  const { rows } = await getPool().query<RequestRow>(
    `UPDATE blood_requests
        SET ${sets.join(", ")}
      WHERE upper(short_code) = $1
        AND status = 'ACTIVE'
      RETURNING *`,
    params,
  );
  return rows[0] ? mapRequest(rows[0]) : null;
}

/**
 * Stamp an active request as having a verified contact phone. The caller must
 * first confirm the phone with the OTP API, so this only records the result.
 */
export async function markRequestPhoneVerified(
  code: string,
): Promise<BloodRequest | null> {
  if (!(await ready())) return memMarkRequestPhoneVerified(code);
  const { rows } = await getPool().query<RequestRow>(
    `UPDATE blood_requests
        SET phone_verified = true
      WHERE upper(short_code) = $1
        AND status = 'ACTIVE'
      RETURNING *`,
    [code.trim().toUpperCase()],
  );
  return rows[0] ? mapRequest(rows[0]) : null;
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
  const { rows } = await getPool().query<RequestRow>(
    `UPDATE blood_requests
        SET outcome = $2::text,
            outcome_at = now()
      WHERE upper(short_code) = $1
      RETURNING *`,
    [code.trim().toUpperCase(), value],
  );
  if (rows[0] && value === "ARRANGED" && existing?.outcome !== "ARRANGED") {
    const { rows: offerRows } = await getPool().query<{ phone: string }>(
      `SELECT DISTINCT phone FROM donor_alerts
        WHERE request_id = $1::uuid AND donor_response = 'OFFERED'`,
      [rows[0].id],
    );
    for (const offer of offerRows) {
      await recordDonorFulfillment(offer.phone).catch(() => undefined);
    }
  }
  const updated = rows[0] ? mapRequest(rows[0]) : null;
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
  const { rows } = await getPool().query<RequestRow>(
    `UPDATE blood_requests
        SET outcome = $2::text,
            outcome_at = now()
      WHERE upper(short_code) = $1
      RETURNING *`,
    [code.trim().toUpperCase(), value],
  );
  if (rows[0] && value === "ARRANGED" && found.outcome !== "ARRANGED") {
    await recordDonorFulfillment(donorPhone).catch(() => undefined);
  }
  const updated = rows[0] ? mapRequest(rows[0]) : null;
  if (
    updated &&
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
  const { rows } = await getPool().query<RequestRow>(
    `SELECT br.*
       FROM blood_requests br
      WHERE br.status = 'ACTIVE'
        AND br.escalated_at IS NULL
        AND (
          (br.urgency = 'CRITICAL' AND br.created_at <= now() - interval '20 minutes')
          OR (br.urgency <> 'CRITICAL' AND br.created_at <= now() - interval '60 minutes')
        )
        AND NOT EXISTS (
          SELECT 1 FROM donor_offers d WHERE d.request_id = br.id
        )
      ORDER BY br.created_at ASC`,
  );
  return rows.map(mapRequest);
}

export async function markRequestEscalated(
  id: string,
): Promise<BloodRequest | null> {
  if (!(await ready())) return memMarkRequestEscalated(id);
  const { rows } = await getPool().query<RequestRow>(
    `UPDATE blood_requests
        SET escalated_at = now()
      WHERE id = $1::uuid
      RETURNING *`,
    [id],
  );
  return rows[0] ? mapRequest(rows[0]) : null;
}

export async function markBankFallbackRecorded(
  id: string,
): Promise<BloodRequest | null> {
  if (!(await ready())) return memMarkBankFallbackRecorded(id);
  const { rows } = await getPool().query<RequestRow>(
    `UPDATE blood_requests
        SET bank_fallback_recorded_at = now()
      WHERE id = $1::uuid
      RETURNING *`,
    [id],
  );
  return rows[0] ? mapRequest(rows[0]) : null;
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
  const { rows } = await getPool().query<RequestRow>(
    `UPDATE blood_requests
        SET status = $2::text,
            fulfilled_at = CASE WHEN $2::text = 'FULFILLED' THEN now() ELSE NULL END,
            patient_name = CASE WHEN $2::text = 'ACTIVE' THEN patient_name ELSE NULL END,
            notes = CASE WHEN $2::text = 'ACTIVE' THEN notes ELSE NULL END,
            contact_phone = CASE WHEN $2::text = 'ACTIVE' THEN contact_phone ELSE 'purged' END,
            requester_wa_id = CASE WHEN $2::text = 'ACTIVE' THEN requester_wa_id ELSE NULL END,
            hospital_confirmation_token_hash = CASE WHEN $2::text = 'ACTIVE' THEN hospital_confirmation_token_hash ELSE NULL END,
            hospital_confirmation_expires_at = CASE WHEN $2::text = 'ACTIVE' THEN hospital_confirmation_expires_at ELSE NULL END,
            hospital_confirmed_at = CASE WHEN $2::text = 'ACTIVE' THEN hospital_confirmed_at ELSE NULL END,
            hospital_confirmed_by_name = CASE WHEN $2::text = 'ACTIVE' THEN hospital_confirmed_by_name ELSE NULL END,
            hospital_confirmed_by_role = CASE WHEN $2::text = 'ACTIVE' THEN hospital_confirmed_by_role ELSE NULL END,
            reserved_bank_id = CASE WHEN $2::text = 'ACTIVE' THEN reserved_bank_id ELSE NULL END,
            reserved_bank_group = CASE WHEN $2::text = 'ACTIVE' THEN reserved_bank_group ELSE NULL END,
            reserved_bank_units = CASE WHEN $2::text = 'ACTIVE' THEN reserved_bank_units ELSE NULL END,
            bank_reserved_at = CASE WHEN $2::text = 'ACTIVE' THEN bank_reserved_at ELSE NULL END
      WHERE upper(short_code) = $1
      RETURNING *`,
    [code.trim().toUpperCase(), status],
  );
  if (rows[0] && status !== "ACTIVE") {
    await getPool()
      .query(
        `UPDATE contact_relays
            SET status = 'CLOSED'
          WHERE request_id = $1::uuid
            AND status = 'OPEN'`,
        [rows[0].id],
      )
      .catch(() => undefined);
    if ((status === "EXPIRED" || status === "CANCELLED") && existing?.status === "ACTIVE") {
      await recordNoShowsForRequest(rows[0].id).catch(() => undefined);
    }
  }
  const updated = rows[0] ? mapRequest(rows[0]) : null;
  if (updated && existing?.status && existing.status !== status) {
    await recordRequestStatusChange({
      shortCode: updated.shortCode,
      requestId: updated.id,
      fromStatus: existing.status,
      toStatus: status,
      actor,
    }).catch(() => undefined);
  }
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

  const allowWhatsApp = channels.whatsapp ?? true;
  const allowTelegram = channels.telegram ?? true;
  const pool = getPool();
  const { rows } = await pool.query<{
    id: string;
    short_code: string;
    requester_wa_id: string | null;
    contact_phone: string;
    expires_at: Date;
  }>(
    `SELECT id, short_code, requester_wa_id, contact_phone, expires_at
       FROM blood_requests
      WHERE status = 'ACTIVE'
        AND expires_at > now()
        AND expires_at <= now() + interval '2 hours'
        AND renewal_reminder_sent_at IS NULL
        AND (
          renewal_claim_expires_at IS NULL
          OR renewal_claim_expires_at < now()
        )
        AND (
          ($2::boolean AND (requester_wa_id IS NULL OR requester_wa_id NOT LIKE 'tg:%'))
          OR ($3::boolean AND requester_wa_id LIKE 'tg:%')
        )
      ORDER BY expires_at ASC
      LIMIT $1
      FOR UPDATE SKIP LOCKED`,
    [Math.min(200, Math.max(1, limit)), allowWhatsApp, allowTelegram],
  );

  const claimed: RenewalReminder[] = [];
  for (const row of rows) {
    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const updated = await pool.query(
      `UPDATE blood_requests
          SET renewal_claim_expires_at = now() + interval '10 minutes',
              renew_token_hash = $2
        WHERE id = $1
          AND status = 'ACTIVE'
          AND renewal_reminder_sent_at IS NULL
          AND (
            renewal_claim_expires_at IS NULL
            OR renewal_claim_expires_at < now()
          )
        RETURNING id`,
      [row.id, tokenHash],
    );
    if ((updated.rowCount ?? 0) !== 1) continue;
    claimed.push({
      id: row.id,
      shortCode: row.short_code,
      requesterWaId: row.requester_wa_id,
      contactPhone: row.contact_phone,
      expiresAt: iso(row.expires_at),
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
  const { rowCount } = await getPool().query(
    `UPDATE blood_requests
        SET renewal_reminder_sent_at = now(),
            renewal_claim_expires_at = NULL
      WHERE id = $1
        AND renew_token_hash = $2
        AND renewal_reminder_sent_at IS NULL`,
    [id, tokenHash],
  );
  return (rowCount ?? 0) === 1;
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
  await getPool()
    .query(
      `UPDATE blood_requests
          SET renewal_claim_expires_at = NULL,
              renew_token_hash = NULL
        WHERE id = $1
          AND renew_token_hash = $2
          AND renewal_reminder_sent_at IS NULL`,
      [id, tokenHash],
    )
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
  const { rows } = await getPool().query<RequestRow>(
    `UPDATE blood_requests
        SET expires_at = GREATEST(expires_at, now()) + interval '24 hours',
            renew_token_hash = NULL,
            renewed_at = now()
      WHERE upper(short_code) = $1
        AND status = 'ACTIVE'
        AND renew_token_hash = $2
      RETURNING *`,
    [code.trim().toUpperCase(), tokenHash],
  );
  return rows[0] ? mapRequest(rows[0]) : null;
}

/** Health-check probe: one round trip that also creates the schema if needed. */
export async function getRequestById(id: string): Promise<BloodRequest | null> {
  if (!(await ready())) return memGetRequestById(id);
  const { rows } = await getPool().query<RequestRow>(
    `SELECT * FROM blood_requests WHERE id = $1::uuid LIMIT 1`,
    [id],
  );
  return rows[0] ? mapRequest(rows[0]) : null;
}

export async function getRequestsByContactPhone(
  phone: string,
): Promise<BloodRequest[]> {
  if (!(await ready())) return memGetRequestsByContactPhone(phone);
  const { rows } = await getPool().query<RequestRow>(
    `SELECT * FROM blood_requests WHERE contact_phone = $1 ORDER BY created_at DESC`,
    [phone],
  );
  return rows.map(mapRequest);
}

export async function anonymizeRequestsByContactPhone(
  phone: string,
): Promise<number> {
  if (!(await ready())) return memAnonymizeRequestsByContactPhone(phone);
  const { rowCount } = await getPool().query(
    `UPDATE blood_requests
        SET contact_phone = 'purged',
            requester_wa_id = NULL,
            patient_name = NULL,
            notes = NULL,
            status = CASE WHEN status = 'ACTIVE' THEN 'CANCELLED' ELSE status END
      WHERE contact_phone = $1`,
    [phone],
  );
  return rowCount ?? 0;
}

/**
 * Record a `statuses` callback against the alert that produced the message.
 *
 * Meta retries callbacks and can deliver them out of order, so a status is
 * applied only when its timestamp is at least the one already stored: a replay
 * changes nothing and an older event never overwrites a newer one. The update
 * is matched by message id — the caller never passes a phone number or a body.
 */

export async function submitDonorFeedback(
  requestId: string,
  donorPhone: string,
  helpful: boolean,
): Promise<"saved" | "duplicate" | "error"> {
  const normalized = normalizePhone(donorPhone) ?? donorPhone.trim();
  if (!(await ready())) {
    return memSubmitDonorFeedback(requestId, normalized, helpful);
  }
  try {
    await getPool().query(
      `INSERT INTO donor_feedback (id, request_id, donor_phone, helpful)
       VALUES ($1::uuid, $2::uuid, $3, $4)`,
      [makeId(), requestId, normalized, helpful],
    );
  } catch (error) {
    if ((error as { code?: string }).code === "23505") return "duplicate";
    return "error";
  }
  if (helpful) {
    await getPool()
      .query(
        `UPDATE donors SET helpful_count = helpful_count + 1 WHERE phone = $1 OR wa_id = $1`,
        [normalized],
      )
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
  const { rows } = await getPool().query<{
    donor_phone: string;
    helpful: boolean;
    created_at: Date;
  }>(`SELECT donor_phone, helpful, created_at FROM donor_feedback WHERE request_id = $1::uuid`, [
    requestId,
  ]);
  return rows.map((r) => ({
    donorPhone: r.donor_phone,
    helpful: r.helpful,
    createdAt: r.created_at.toISOString(),
  }));
}
