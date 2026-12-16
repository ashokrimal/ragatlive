import {
  COMPATIBLE_DONORS as COMPATIBLE_GROUPS,
  isReadyDonor,
} from "@/shared/blood-logic";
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

export async function pingDatabase(): Promise<{
  ok: boolean;
  mode: "postgres" | "memory" | "none";
  latencyMs: number;
  error?: string;
}> {
  const startedAt = Date.now();
  try {
    const pgReady = await ready();
    if (!pgReady) {
      return {
        ok: true,
        mode: "memory",
        latencyMs: Date.now() - startedAt,
      };
    }
    await getPool().query("SELECT 1");
    return {
      ok: true,
      mode: "postgres",
      latencyMs: Date.now() - startedAt,
    };
  } catch (error) {
    return {
      ok: false,
      mode: "none",
      latencyMs: Date.now() - startedAt,
      error: (error as Error).message,
    };
  }
}

// --- Donor alerts ----------------------------------------------------------

export async function getStats() {
  if (!(await ready())) return memGetStats();
  const [{ rows }, donorResult] = await Promise.all([
    getPool().query<{
      active_requests: string;
      critical_requests: string;
      closed_requests: string;
      expired_requests: string;
      fulfilled_total: string;
      districts_covered: string;
    }>(
      `SELECT
         count(*) FILTER (WHERE status = 'ACTIVE' AND expires_at > now())::text AS active_requests,
         count(*) FILTER (WHERE status = 'ACTIVE' AND expires_at > now() AND urgency = 'CRITICAL')::text AS critical_requests,
         count(*) FILTER (WHERE NOT (status = 'ACTIVE' AND expires_at > now()))::text AS closed_requests,
         count(*) FILTER (WHERE status = 'EXPIRED' OR (status = 'ACTIVE' AND expires_at <= now()))::text AS expired_requests,
         count(*) FILTER (WHERE status = 'FULFILLED')::text AS fulfilled_total,
         (SELECT count(DISTINCT district) FROM blood_requests)::text AS districts_covered
       FROM blood_requests`,
    ),
    getPool().query<{ is_available: boolean; last_donated_at: Date | null }>(
      `SELECT is_available, last_donated_at FROM donors`,
    ),
  ]);
  const row = rows[0];
  const donors = donorResult.rows.map((donor) => ({
    isAvailable: donor.is_available,
    lastDonatedAt: donor.last_donated_at ? iso(donor.last_donated_at) : null,
  }));
  return {
    activeRequests: Number(row?.active_requests ?? 0),
    criticalRequests: Number(row?.critical_requests ?? 0),
    closedRequests: Number(row?.closed_requests ?? 0),
    expiredRequests: Number(row?.expired_requests ?? 0),
    donors: donors.length,
    availableDonors: donors.filter((donor) => isReadyDonor(donor)).length,
    districtsCovered: Number(row?.districts_covered ?? 0),
    fulfilledTotal: Number(row?.fulfilled_total ?? 0),
  };
}

export interface FulfilledTrendPoint {
  date: string;
  count: number;
}

export async function getFulfilledTrend(
  days = 30,
  filter: { from?: string; to?: string; district?: string } = {},
): Promise<FulfilledTrendPoint[]> {
  const safeDays = Math.max(1, Math.min(90, Math.floor(days)));
  if (!(await ready())) return memGetFulfilledTrend(safeDays, filter);

  const { rows } = await getPool().query<{ day: string; count: string }>(
    `WITH series AS (
       SELECT generate_series(
         (CURRENT_DATE - ($1::integer - 1) * interval '1 day')::date,
         CURRENT_DATE,
         interval '1 day'
       )::date AS day
     )
     SELECT to_char(s.day, 'YYYY-MM-DD') AS day,
            count(br.id)::text AS count
       FROM series s
       LEFT JOIN blood_requests br
         ON br.status = 'FULFILLED'
        AND br.fulfilled_at IS NOT NULL
        AND (br.fulfilled_at AT TIME ZONE 'UTC')::date = s.day
        AND ($2::date IS NULL OR br.created_at >= $2::date)
        AND ($3::date IS NULL OR br.created_at < $3::date + interval '1 day')
        AND ($4::text IS NULL OR br.district = $4)
      GROUP BY s.day
      ORDER BY s.day ASC`,
    [safeDays, filter.from || null, filter.to || null, filter.district || null],
  );

  return rows.map((row) => ({
    date: row.day,
    count: Number(row.count ?? 0),
  }));
}
