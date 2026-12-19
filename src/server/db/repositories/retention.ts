import { getPool, ready } from "../client";
import { memPurgeExpiredData } from "../memory";
import { RETENTION_DAYS, type PurgeSummary } from "@/server/retention";

/**
 * Delete or scrub data that RagatLive no longer needs.
 *
 * Completed requests keep their row for statistics but lose the contact
 * number, patient name, notes and requester id. Message bodies, relay codes,
 * webhook ids and OTP rows are deleted outright. A donor who switched
 * availability off two years ago is removed.
 */
export async function purgeExpiredData(
  now: Date = new Date(),
): Promise<PurgeSummary> {
  if (!(await ready())) return memPurgeExpiredData(now);

  const pool = getPool();
  const at = now.toISOString();

  const requests = await pool.query(
    `UPDATE blood_requests
        SET contact_phone = 'purged',
            patient_name = NULL,
            notes = NULL,
            requester_wa_id = NULL
      WHERE status <> 'ACTIVE'
        AND created_at < $1::timestamptz - ($2::int * interval '1 day')
        AND contact_phone <> 'purged'`,
    [at, RETENTION_DAYS.completedRequestPii],
  );

  const reports = await pool.query(
    `UPDATE abuse_reports
        SET reporter_phone = NULL,
            details = NULL
      WHERE created_at < $1::timestamptz - ($2::int * interval '1 day')
        AND (reporter_phone IS NOT NULL OR details IS NOT NULL)`,
    [at, RETENTION_DAYS.abuseReportPii],
  );

  const verifications = await pool.query(
    `DELETE FROM phone_verifications
      WHERE created_at < $1::timestamptz - ($2::int * interval '1 day')`,
    [at, RETENTION_DAYS.phoneVerification],
  );

  const deliveries = await pool.query(
    `DELETE FROM webhook_deliveries
      WHERE received_at < $1::timestamptz - ($2::int * interval '1 day')`,
    [at, RETENTION_DAYS.webhookDelivery],
  );

  const messages = await pool.query(
    `DELETE FROM message_logs
      WHERE created_at < $1::timestamptz - ($2::int * interval '1 day')`,
    [at, RETENTION_DAYS.messageLog],
  );

  const relays = await pool.query(
    `DELETE FROM contact_relays
      WHERE created_at < $1::timestamptz - ($2::int * interval '1 day')`,
    [at, RETENTION_DAYS.contactRelay],
  );

  // Close relays that have been idle for a week before they are deleted.
  await pool.query(
    `UPDATE contact_relays
        SET status = 'CLOSED'
      WHERE status = 'OPEN'
        AND created_at < $1::timestamptz - (7 * interval '1 day')
        AND NOT EXISTS (
              SELECT 1 FROM relay_messages
               WHERE relay_id = contact_relays.id
                 AND created_at > $1::timestamptz - (7 * interval '1 day')
            )`,
    [at],
  );

  const relayMessages = await pool.query(
    `DELETE FROM relay_messages
      WHERE created_at < $1::timestamptz - ($2::int * interval '1 day')`,
    [at, RETENTION_DAYS.contactRelay],
  );

  // Predictive alerts hold a donor phone number. The frequency caps only
  // look back 30 days, so older rows have no operational use.
  const predictiveAlerts = await pool.query(
    `DELETE FROM predictive_alerts
      WHERE created_at < $1::timestamptz - ($2::int * interval '1 day')`,
    [at, RETENTION_DAYS.predictiveAlert],
  );

  const donors = await pool.query(
    `DELETE FROM donors
      WHERE is_available = false
        AND created_at < $1::timestamptz - ($2::int * interval '1 day')`,
    [at, RETENTION_DAYS.inactiveDonor],
  );

  return {
    scrubbedRequests: requests.rowCount ?? 0,
    scrubbedReports: reports.rowCount ?? 0,
    deletedPhoneVerifications: verifications.rowCount ?? 0,
    deletedWebhookDeliveries: deliveries.rowCount ?? 0,
    deletedMessageLogs: messages.rowCount ?? 0,
    deletedContactRelays: relays.rowCount ?? 0,
    deletedPredictiveAlerts: predictiveAlerts.rowCount ?? 0,
    deletedDonors: donors.rowCount ?? 0,
  };
}
