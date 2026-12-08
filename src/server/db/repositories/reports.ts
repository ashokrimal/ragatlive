import { COMPATIBLE_DONORS as COMPATIBLE_GROUPS } from "@/shared/blood-logic";
import type {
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
import { makeId, makeShortCode } from "@/shared/utils";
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
import {
  memCancelForAbuse,
  memClaimDonorAlerts,
  memClaimDonorEmailAlerts,
  memClaimWhatsAppMessage,
  memClearSession,
  memCountAbuseReports,
  memCountActiveRequestsForPhone,
  memCountDonorResponses,
  memCreateRequest,
  memExpireStale,
  memFindRecentDuplicateRequest,
  memGetActiveRequestForWaId,
  memGetAlertDeliverySummary,
  memGetDonorAlertByMessageId,
  memGetDonorByPhone,
  memGetEmailAlertDeliverySummary,
  memGetFulfilledTrend,
  memGetLatestActiveAlertForDonor,
  memGetRequestByCode,
  memGetRequestById,
  memGetSession,
  memGetStats,
  memListAbuseReports,
  memListAlertCandidates,
  memListDonorResponses,
  memListDonors,
  memListEmailAlertCandidates,
  memListFailedDonorAlerts,
  memListRequests,
  memListRetryableDonorAlerts,
  memLogMessage,
  memMarkDonorAlert,
  memMarkDonorDonated,
  memMarkDonorEmailAlert,
  memOptOutDonorEmail,
  memRecordAbuseReport,
  memRecordDonorResponse,
  memRecordWhatsAppDelivery,
  memRegisterDonor,
  memSaveSession,
  memSetDonorAvailability,
  memSetRequestStatus,
  memUpdateDonorAlertPreferences,
} from "../memory";

export interface AbuseReportInput {
  requestId: string;
  shortCode: string;
  reason: string;
  details: string | null;
  reporterPhone: string | null;
  /** Normalised reporter identity: their number, or their address if anonymous. */
  reporterKey: string;
}

/** Record one report. Returns false when this reporter already reported it. */
export async function recordAbuseReport(
  input: AbuseReportInput,
): Promise<boolean> {
  if (!(await ready())) return memRecordAbuseReport(input);
  const { rowCount } = await getPool().query(
    `INSERT INTO abuse_reports (
       id, request_id, short_code, reason, details, reporter_phone, reporter_key
     ) VALUES (gen_random_uuid(), $1, upper($2), $3, $4, $5, $6)
     ON CONFLICT (upper(short_code), reporter_key) DO NOTHING`,
    [
      input.requestId,
      input.shortCode,
      input.reason,
      input.details?.slice(0, 500) ?? null,
      input.reporterPhone,
      input.reporterKey,
    ],
  );
  return (rowCount ?? 0) > 0;
}

/** Distinct reporters, not raw rows, decide when a request is taken down. */
export async function countAbuseReports(shortCode: string): Promise<number> {
  if (!(await ready())) return memCountAbuseReports(shortCode);
  const { rows } = await getPool().query<{ reports: string }>(
    `SELECT count(DISTINCT reporter_key)::text AS reports
       FROM abuse_reports WHERE upper(short_code) = upper($1)`,
    [shortCode],
  );
  return Number(rows[0]?.reports ?? 0);
}

/** Hide an abusive/fake request: CANCELLED closes it and hides its number. */
export async function cancelForAbuse(shortCode: string): Promise<boolean> {
  if (!(await ready())) return memCancelForAbuse(shortCode);
  const { rowCount } = await getPool().query(
    `UPDATE blood_requests
        SET status = 'CANCELLED'
      WHERE upper(short_code) = upper($1) AND status = 'ACTIVE'`,
    [shortCode],
  );
  return (rowCount ?? 0) > 0;
}

export interface AbuseReportRow {
  shortCode: string;
  reason: string;
  details: string | null;
  reporterPhone: string | null;
  createdAt: string;
}

/** Moderator view of reports, newest first. */
export async function listAbuseReports(
  shortCode?: string,
  limit = 100,
): Promise<AbuseReportRow[]> {
  if (!(await ready())) return memListAbuseReports(shortCode, limit);
  const { rows } = await getPool().query<{
    short_code: string;
    reason: string;
    details: string | null;
    reporter_phone: string | null;
    created_at: Date;
  }>(
    `SELECT short_code, reason, details, reporter_phone, created_at
       FROM abuse_reports
      ${shortCode ? "WHERE upper(short_code) = upper($2)" : ""}
      ORDER BY created_at DESC
      LIMIT $1`,
    shortCode ? [limit, shortCode] : [limit],
  );
  return rows.map((row) => ({
    shortCode: row.short_code,
    reason: row.reason,
    details: row.details,
    reporterPhone: row.reporter_phone,
    createdAt: iso(row.created_at),
  }));
}

