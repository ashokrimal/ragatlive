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
import { redactLogBody } from "@/server/redact";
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

export async function getSession(
  waId: string,
): Promise<WhatsAppSession | null> {
  if (!(await ready())) return memGetSession(waId);
  const { rows } = await getPool().query<SessionRow>(
    `SELECT * FROM whatsapp_sessions WHERE wa_id = $1`,
    [waId],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    waId: row.wa_id,
    currentIntent: row.current_intent,
    draftPayload: row.draft_payload ?? {},
    updatedAt: iso(row.updated_at),
  };
}

export async function saveSession(
  waId: string,
  intent: WhatsAppSession["currentIntent"],
  draftPayload: Record<string, unknown>,
): Promise<void> {
  if (!(await ready())) {
    memSaveSession(waId, intent, draftPayload);
    return;
  }
  await getPool().query(
    `INSERT INTO whatsapp_sessions (wa_id, current_intent, draft_payload, updated_at)
     VALUES ($1, $2, $3::jsonb, now())
     ON CONFLICT (wa_id) DO UPDATE SET
       current_intent = EXCLUDED.current_intent,
       draft_payload = EXCLUDED.draft_payload,
       updated_at = now()`,
    [waId, intent, JSON.stringify(draftPayload ?? {})],
  );
}

export async function clearSession(waId: string): Promise<void> {
  if (!(await ready())) {
    memClearSession(waId);
    return;
  }
  await getPool().query(`DELETE FROM whatsapp_sessions WHERE wa_id = $1`, [waId]);
}

export async function logMessage(
  waId: string,
  direction: MessageLog["direction"],
  body: string,
): Promise<void> {
  const safeBody = redactLogBody(body);
  if (!(await ready())) {
    memLogMessage(waId, direction, safeBody);
    return;
  }
  const pool = getPool();
  await pool.query<MessageRow>(
    `INSERT INTO message_logs (id, wa_id, direction, body, created_at)
     VALUES ($1, $2, $3, $4, now())`,
    [makeId(), waId, direction, safeBody],
  );
  // Keep the log small, as the file store did (last 500 messages).
  await pool.query(
    `DELETE FROM message_logs
      WHERE id IN (
        SELECT id FROM message_logs ORDER BY created_at DESC, id DESC OFFSET 500
      )`,
  );
}

/**
 * Claim one inbound WhatsApp message id before handling it. Meta retries until
 * it is acknowledged and every retry carries the same id, so the primary key is
 * what stops a retry from posting a request — or sending a reply — twice. Ids
 * older than a week are pruned in the same round trip; Meta gives up sooner.
 */
export async function claimWhatsAppMessage(messageId: string): Promise<boolean> {
  if (!(await ready())) return memClaimWhatsAppMessage(messageId);
  const { rows } = await getPool().query<{ claimed: boolean }>(
    `WITH claimed AS (
       INSERT INTO webhook_deliveries (message_id) VALUES ($1)
       ON CONFLICT (message_id) DO NOTHING
       RETURNING 1
     ), pruned AS (
       DELETE FROM webhook_deliveries
        WHERE received_at < now() - interval '7 days'
     )
     SELECT EXISTS (SELECT 1 FROM claimed) AS claimed`,
    [messageId.slice(0, 120)],
  );
  return rows[0]?.claimed ?? false;
}
