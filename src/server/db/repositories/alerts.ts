import {
  applyScheduleFilter,
  type AvailabilitySchedule,
} from "@/shared/availability";
import {
  COMPATIBLE_DONORS as COMPATIBLE_GROUPS,
  compatibleRecipientGroups,
} from "@/shared/blood-logic";
import { hospitalCoordinates, haversineKm } from "@/shared/hospitals";
import { getDonorByPhone, recordDonorOffer } from "./donors";
import { isEligibleDonor, toEligibilityDonor } from "@/shared/donor-eligibility";
import { donorReliabilityScore, donorReliabilityTier } from "@/shared/donor-reputation";
import type {
  BloodGroup,
  BloodRequest,
  Database,
  Donor,
  DonorAlertChannel,
  DonorWebAlert,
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
import { isSmsConfigured } from "@/server/sms";
import { normalizePhone } from "@/shared/utils";
import { isVoiceConfigured } from "@/server/voice";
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
  memClaimAlertDispatch,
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
  memGetRequestAlertDelivery,
  memGetDonorAlertByMessageId,
  memGetDonorByPhone,
  memGetEmailAlertDeliverySummary,
  memGetFulfilledTrend,
  memGetLatestActiveAlertForDonor,
  memGetLatestPendingConfirmationAlertForDonor,
  memMarkDonorAlertPendingConfirmation,
  memGetRequestByCode,
  memGetRequestById,
  memGetSession,
  memGetStats,
  memListAbuseReports,
  memListAlertCandidates,
  memListDonorResponses,
  memListDonorWebAlerts,
  memListDonors,
  memListEmailAlertCandidates,
  memListFailedDonorAlerts,
  memListDonorAlerts,
  memListRequests,
  memListRetryableDonorAlerts,
  memLogMessage,
  memMarkDonorAlert,
  memMarkDonorDonated,
  memMarkDonorEmailAlert,
  memOptOutDonorEmail,
  memRecordAbuseReport,
  memRecordDonorResponse,
  memRecordDonorCheckIn,
  memRecordWhatsAppDelivery,
  memRegisterDonor,
  memSaveSession,
  memSetDonorAvailability,
  memSetRequestStatus,
  memUpdateDonorAlertPreferences,
} from "../memory";

export interface AlertCandidate {
  phone: string;
  waId: string | null;
  discordUserId: string | null;
  bloodGroup: BloodGroup;
  district: string;
  /** Where this donor can be reached: a `tg:` wa_id means Telegram. */
  channel: DonorAlertChannel;
}

/**
 * Donors who can actually help with this request: same district, compatible
 * group, opted in, and past the 90-day cooldown. The requester's own number is
 * never alerted. Ordered so people who have not donated in a long time (or
 * never) go first, then the limit keeps a single request from becoming a
 * broadcast to the whole network.
 */
export async function listAlertCandidates(
  request: BloodRequest,
  limit: number,
  options: { widen?: boolean } = {},
): Promise<AlertCandidate[]> {
  const widen = options.widen === true;
  if (!(await ready())) return memListAlertCandidates(request, limit, options);
  const groups = COMPATIBLE_GROUPS[request.bloodGroup] ?? [];
  if (groups.length === 0 || limit <= 0) return [];
  const smsConfigured = isSmsConfigured();
  const voiceConfigured = isVoiceConfigured();

  const { rows } = await getPool().query<{
    phone: string;
    wa_id: string | null;
    discord_user_id: string | null;
    telegram_user_id: string | null;
    alert_platform: string | null;
    blood_group: BloodGroup;
    district: string;
    last_donated_at: Date | null;
    last_no_show_at: Date | null;
    created_at: Date;
    location_consent: boolean;
    offer_count: number | null;
    fulfillment_count: number | null;
    helpful_count: number | null;
    no_show_count: number | null;
    cooldown_violation_count: number | null;
    response_time_ms: number | null;
    avg_response_time_ms: number | null;
    location_lat: number | null;
    location_lng: number | null;
    whatsapp_opt_in: boolean;
    sms_opt_in: boolean;
    voice_opt_in: boolean;
    availability_schedule: unknown;
  }>(
    `SELECT phone, wa_id, discord_user_id, telegram_user_id, alert_platform,
            blood_group, district,
            last_donated_at, created_at, location_consent, location_lat, location_lng,
            whatsapp_opt_in, sms_opt_in, voice_opt_in, availability_schedule,
            offer_count, fulfillment_count, helpful_count, no_show_count, cooldown_violation_count,
            age, weight_kg, health_ok, eligibility_confirmed_at,
            last_no_show_at, response_time_ms, avg_response_time_ms
       FROM donors
      WHERE (
              (NOT $8::boolean AND (
                (cardinality(alert_districts) = 0 AND district = $1)
             OR (cardinality(alert_districts) > 0 AND $1 = ANY(alert_districts))
              ))
           OR ($8::boolean AND NOT (
                (cardinality(alert_districts) = 0 AND district = $1)
             OR (cardinality(alert_districts) > 0 AND $1 = ANY(alert_districts))
              ))
            )
        AND (NOT $8::boolean OR NOT EXISTS (
              SELECT 1 FROM donor_alerts da
               WHERE da.request_id = $7::uuid AND da.phone = donors.phone
            ))
        AND is_available
        AND (whatsapp_opt_in OR (sms_opt_in AND $5::boolean) OR (voice_opt_in AND $6::boolean))
        AND blood_group = ANY($2::text[])
        AND phone <> $3
        AND (last_donated_at IS NULL OR last_donated_at <= now() - interval '90 days')
        AND (age IS NULL OR (age >= 18 AND age <= 65))
        AND (weight_kg IS NULL OR weight_kg >= 50)
        AND (health_ok IS NOT FALSE)
        AND (eligibility_confirmed_at IS NULL OR eligibility_confirmed_at > now() - interval '90 days')
        AND last_confirmed_at > now() - interval '180 days'
        AND COALESCE(alerts_paused, false) = false
        AND (daily_alert_cap IS NULL OR (SELECT COUNT(*) FROM donor_alerts da2 WHERE da2.phone = donors.phone AND da2.created_at >= date_trunc('day', now())) < daily_alert_cap)
        AND NOT (
              quiet_hours_start IS NOT NULL AND quiet_hours_end IS NOT NULL AND
              CASE WHEN quiet_hours_start < quiet_hours_end
                   THEN EXTRACT(HOUR FROM now())::int >= quiet_hours_start AND EXTRACT(HOUR FROM now())::int < quiet_hours_end
                   WHEN quiet_hours_start > quiet_hours_end
                   THEN EXTRACT(HOUR FROM now())::int >= quiet_hours_start OR EXTRACT(HOUR FROM now())::int < quiet_hours_end
                   ELSE false
              END
            )
        AND (cardinality(alert_blood_groups) = 0 OR $4 = ANY(alert_blood_groups))`,
    [request.district, groups, request.contactPhone, request.bloodGroup, smsConfigured, voiceConfigured, request.id, widen],
  );

  const hosp = hospitalCoordinates(request.hospitalName, request.district);
  const eligibleRows = rows.filter((row) => {
    const tier = donorReliabilityTier({
      offerCount: row.offer_count,
      fulfillmentCount: row.fulfillment_count,
      helpfulCount: row.helpful_count,
      noShowCount: row.no_show_count,
      cooldownViolationCount: row.cooldown_violation_count,
      lastNoShowAt: row.last_no_show_at
        ? row.last_no_show_at.toISOString()
        : null,
      bloodGroup: row.blood_group,
    });
    return tier !== "watch";
  });

  const withDistance = eligibleRows.map((row) => {
    let distance: number | null = null;
    if (
      row.location_consent &&
      typeof row.location_lat === "number" &&
      typeof row.location_lng === "number" &&
      hosp
    ) {
      distance = haversineKm(
        { lat: row.location_lat, lng: row.location_lng },
        hosp,
      );
    }
    return { row, distance };
  });

  const scheduleAtMs = Date.parse(request.createdAt);
  const scheduleAt = Number.isFinite(scheduleAtMs)
    ? new Date(scheduleAtMs)
    : new Date();
  const scheduleFiltered = applyScheduleFilter(
    withDistance,
    (item) =>
      (item.row.availability_schedule as AvailabilitySchedule | null) ?? [],
    scheduleAt,
  );

  scheduleFiltered.sort((a, b) => {
    const aHas = a.distance !== null;
    const bHas = b.distance !== null;
    if (aHas && !bHas) return -1;
    if (!aHas && bHas) return 1;
    if (aHas && bHas && a.distance !== b.distance) {
      return (a.distance as number) - (b.distance as number);
    }
    const aScore = donorReliabilityScore({
      offerCount: a.row.offer_count,
      fulfillmentCount: a.row.fulfillment_count,
      helpfulCount: a.row.helpful_count,
      noShowCount: a.row.no_show_count,
      cooldownViolationCount: a.row.cooldown_violation_count,
      lastNoShowAt: a.row.last_no_show_at
        ? a.row.last_no_show_at.toISOString()
        : null,
      bloodGroup: a.row.blood_group,
    });
    const bScore = donorReliabilityScore({
      offerCount: b.row.offer_count,
      fulfillmentCount: b.row.fulfillment_count,
      helpfulCount: b.row.helpful_count,
      noShowCount: b.row.no_show_count,
      cooldownViolationCount: b.row.cooldown_violation_count,
      lastNoShowAt: b.row.last_no_show_at
        ? b.row.last_no_show_at.toISOString()
        : null,
      bloodGroup: b.row.blood_group,
    });
    if (Math.abs(aScore - bScore) > 0.001) {
      return bScore - aScore;
    }
    const aResponseTime =
      a.row.avg_response_time_ms ?? a.row.response_time_ms;
    const bResponseTime =
      b.row.avg_response_time_ms ?? b.row.response_time_ms;
    if (aResponseTime != null && bResponseTime != null && aResponseTime !== bResponseTime) {
      return aResponseTime - bResponseTime;
    }
    if (aResponseTime != null && bResponseTime == null) return -1;
    if (aResponseTime == null && bResponseTime != null) return 1;
    const aLast = a.row.last_donated_at ? a.row.last_donated_at.toISOString() : null;
    const bLast = b.row.last_donated_at ? b.row.last_donated_at.toISOString() : null;
    if (!aLast && bLast) return -1;
    if (aLast && !bLast) return 1;
    if (aLast && bLast) {
      const diff = aLast.localeCompare(bLast);
      if (diff !== 0) return diff;
    }
    return a.row.created_at.toISOString().localeCompare(b.row.created_at.toISOString());
  });

  // Limit the number of donors, not the number of transports: a donor who is
  // linked on several platforms should still be reached on all of them.
  const selectedDonors = scheduleFiltered.slice(0, limit);

  const candidates: Array<{
    phone: string;
    waId: string | null;
    discordUserId: string | null;
    bloodGroup: BloodGroup;
    district: string;
    channel: DonorAlertChannel;
    distance: number | null;
  }> = [];

  for (const { row, distance } of selectedDonors) {
    const pref = row.alert_platform;
    const include = (platform: DonorAlertChannel) =>
      !pref || pref === platform;

    const platforms: DonorAlertChannel[] = [];
    if (
      include("WHATSAPP") &&
      row.whatsapp_opt_in &&
      row.wa_id &&
      !row.wa_id.startsWith("tg:") &&
      !row.wa_id.startsWith("web:")
    ) {
      platforms.push("WHATSAPP");
    }
    if (
      include("TELEGRAM") &&
      (row.wa_id?.startsWith("tg:") || row.telegram_user_id)
    ) {
      platforms.push("TELEGRAM");
    }
    if (include("DISCORD") && row.discord_user_id) {
      platforms.push("DISCORD");
    }
    if (include("SMS") && smsConfigured && row.sms_opt_in) {
      platforms.push("SMS");
    }
    if (include("VOICE") && voiceConfigured && row.voice_opt_in) {
      platforms.push("VOICE");
    }

    for (const channel of platforms) {
      candidates.push({
        phone: row.phone,
        waId:
          channel === "TELEGRAM"
            ? row.wa_id?.startsWith("tg:")
              ? row.wa_id
              : row.telegram_user_id
              ? `tg:${row.telegram_user_id}`
              : null
            : row.wa_id,
        discordUserId: row.discord_user_id,
        bloodGroup: row.blood_group,
        district: row.district,
        channel,
        distance,
      });
    }
  }

  return candidates.map(({ distance: _distance, ...candidate }) => candidate);
}

export async function listDonorWebAlerts(
  phone: string,
  limit = 20,
): Promise<DonorWebAlert[]> {
  if (!(await ready())) return memListDonorWebAlerts(phone, limit);
  if (limit <= 0) return [];

  const { rows: donorRows } = await getPool().query<{ blood_group: BloodGroup }>(
    `SELECT blood_group FROM donors WHERE phone = $1 LIMIT 1`,
    [phone],
  );
  const donor = donorRows[0];
  if (!donor) return [];

  const recipientGroups = compatibleRecipientGroups(donor.blood_group);
  if (recipientGroups.length === 0) return [];

  const { rows } = await getPool().query<{
    short_code: string;
    blood_group: BloodGroup;
    units_needed: number;
    urgency: Urgency;
    hospital_name: string;
    city: string;
    district: string;
    created_at: Date;
    expires_at: Date;
  }>(
    `SELECT br.short_code, br.blood_group, br.units_needed, br.urgency,
            br.hospital_name, br.city, br.district, br.created_at, br.expires_at
       FROM blood_requests br
       JOIN donors d ON d.phone = $1
      WHERE br.status = 'ACTIVE'
        AND br.expires_at > now()
        AND br.contact_phone <> d.phone
        AND d.is_available
        AND d.last_confirmed_at > now() - interval '180 days'
        AND (d.last_donated_at IS NULL OR d.last_donated_at <= now() - interval '90 days')
        AND (
              (cardinality(d.alert_districts) = 0 AND br.district = d.district)
           OR (cardinality(d.alert_districts) > 0 AND br.district = ANY(d.alert_districts))
            )
        AND (
              cardinality(d.alert_blood_groups) = 0
           OR br.blood_group = ANY(d.alert_blood_groups)
            )
        AND br.blood_group = ANY($2::text[])
      ORDER BY br.created_at DESC
      LIMIT $3`,
    [phone, recipientGroups, limit],
  );

  return rows.map((row) => ({
    shortCode: row.short_code,
    bloodGroup: row.blood_group,
    unitsNeeded: row.units_needed,
    urgency: row.urgency,
    hospitalName: row.hospital_name,
    city: row.city,
    district: row.district,
    createdAt: iso(row.created_at),
    expiresAt: iso(row.expires_at),
  }));
}

export async function listEmailAlertCandidates(
  request: BloodRequest,
  limit: number,
): Promise<EmailAlertCandidate[]> {
  if (!(await ready())) return memListEmailAlertCandidates(request, limit);
  const groups = COMPATIBLE_GROUPS[request.bloodGroup] ?? [];
  if (groups.length === 0 || limit <= 0) return [];

  const { rows } = await getPool().query<{
    phone: string;
    email: string;
    blood_group: BloodGroup;
    district: string;
    availability_schedule: unknown;
    created_at: Date;
    last_donated_at: Date | null;
  }>(
    `SELECT phone, email, blood_group, district, availability_schedule,
            created_at, last_donated_at
       FROM donors
      WHERE (
              (cardinality(alert_districts) = 0 AND district = $1)
           OR (cardinality(alert_districts) > 0 AND $1 = ANY(alert_districts))
            )
        AND is_available
        AND email_opt_in
        AND email IS NOT NULL
        AND email <> ''
        AND NOT EXISTS (SELECT 1 FROM email_suppressions s WHERE s.email = lower(donors.email))
        AND blood_group = ANY($2::text[])
        AND phone <> $3
        AND (last_donated_at IS NULL OR last_donated_at <= now() - interval '90 days')
        AND (age IS NULL OR (age >= 18 AND age <= 65))
        AND (weight_kg IS NULL OR weight_kg >= 50)
        AND (health_ok IS NOT FALSE)
        AND (eligibility_confirmed_at IS NULL OR eligibility_confirmed_at > now() - interval '90 days')
        AND last_confirmed_at > now() - interval '180 days'
        AND (cardinality(alert_blood_groups) = 0 OR $4 = ANY(alert_blood_groups))
      ORDER BY last_donated_at NULLS FIRST, created_at ASC
      LIMIT $5 * 10`,
    [request.district, groups, request.contactPhone, request.bloodGroup, limit],
  );
  // The SQL limit oversamples (10x) because the in-memory schedule filter
  // below may drop rows; without it a district with thousands of donors
  // would load every compatible donor for a single email alert.

  const scheduleAtMs = Date.parse(request.createdAt);
  const scheduleAt = Number.isFinite(scheduleAtMs)
    ? new Date(scheduleAtMs)
    : new Date();
  const scheduleFiltered = applyScheduleFilter(
    rows,
    (row) =>
      (row.availability_schedule as AvailabilitySchedule | null) ?? [],
    scheduleAt,
  );

  return scheduleFiltered.slice(0, limit).map((row) => ({
    phone: row.phone,
    email: row.email,
    bloodGroup: row.blood_group,
    district: row.district,
  }));
}

export interface EmailAlertCandidate {
  phone: string;
  email: string;
  bloodGroup: BloodGroup;
  district: string;
}

export async function claimDonorEmailAlerts(
  requestId: string,
  targets: Array<{ phone: string; email: string }>,
): Promise<string[]> {
  if (targets.length === 0) return [];
  if (!(await ready())) return memClaimDonorEmailAlerts(requestId, targets);
  const phones = targets.map((t) => t.phone);
  const emails = targets.map((t) => t.email);
  const { rows } = await getPool().query<{ email: string }>(
    `INSERT INTO donor_email_alerts (id, request_id, phone, email)
     SELECT gen_random_uuid(), $1::uuid, t.phone, t.email
       FROM unnest($2::varchar[], $3::varchar[]) AS t(phone, email)
     ON CONFLICT (request_id, email) DO NOTHING
     RETURNING email`,
    [requestId, phones, emails],
  );
  return rows.map((row) => row.email);
}

export async function markDonorEmailAlert(
  requestId: string,
  email: string,
  ok: boolean,
  error?: string,
  messageId?: string | null,
): Promise<void> {
  if (!(await ready())) {
    memMarkDonorEmailAlert(requestId, email, ok, error, messageId);
    return;
  }
  await getPool().query(
    `UPDATE donor_email_alerts
        SET status = $3::varchar,
            error = $4,
            message_id = COALESCE($5, message_id)
      WHERE request_id = $1::uuid AND email = $2`,
    [
      requestId,
      email,
      ok ? "SENT" : "FAILED",
      error?.slice(0, 500) ?? null,
      messageId?.slice(0, 160) ?? null,
    ],
  );
}

export interface EmailAlertDeliverySummary {
  total: number;
  sent: number;
  failed: number;
}

export async function getEmailAlertDeliverySummary(): Promise<EmailAlertDeliverySummary> {
  if (!(await ready())) return memGetEmailAlertDeliverySummary();
  const { rows } = await getPool().query<{
    total: string;
    sent: string;
    failed: string;
  }>(
    `SELECT count(*)::text AS total,
            count(*) FILTER (WHERE status = 'SENT')::text AS sent,
            count(*) FILTER (WHERE status = 'FAILED')::text AS failed
       FROM donor_email_alerts`,
  );
  const row = rows[0];
  return {
    total: Number(row?.total ?? 0),
    sent: Number(row?.sent ?? 0),
    failed: Number(row?.failed ?? 0),
  };
}

/**
 * Claim a batch of donors for one request. The unique (request_id, phone) index
 * makes this idempotent: a retry, a double POST or a webhook replay can never
 * send the same donor a second alert for the same request.
 */
export async function claimDonorAlerts(
  requestId: string,
  targets: Array<{ phone: string; channel: DonorAlertChannel }>,
): Promise<Array<{ phone: string; channel: DonorAlertChannel }>> {
  if (targets.length === 0) return [];
  if (!(await ready())) return memClaimDonorAlerts(requestId, targets);
  const phones = targets.map((target) => target.phone);
  const channels = targets.map((target) => target.channel);
  const { rows } = await getPool().query<{ phone: string; channel: DonorAlertChannel }>(
    `INSERT INTO donor_alerts (id, request_id, phone, channel)
     SELECT gen_random_uuid(), $1::uuid, t.phone, t.channel
       FROM unnest($2::varchar[], $3::varchar[]) AS t(phone, channel)
     ON CONFLICT (request_id, phone, channel) DO NOTHING
     RETURNING phone, channel`,
    [requestId, phones, channels],
  );
  return rows.map((row) => ({ phone: row.phone, channel: row.channel }));
}

/**
 * Claim an alert dispatch trigger by idempotency key. Returns true the first
 * time a key is seen and false on any replay, so a repeated trigger never
 * sends a duplicate alert.
 */
export async function claimAlertDispatch(key: string): Promise<boolean> {
  if (!key) return true;
  if (!(await ready())) return memClaimAlertDispatch(key);
  try {
    const { rows } = await getPool().query<{ id: string }>(
      `INSERT INTO alert_dispatches (id, idempotency_key)
       VALUES (gen_random_uuid(), $1)
       ON CONFLICT (idempotency_key) DO NOTHING
       RETURNING id`,
      [key],
    );
    // Keep the in-memory store in sync so a replay in this process is
    // deduped even without another database round trip.
    memClaimAlertDispatch(key);
    return rows.length > 0;
  } catch (error) {
    console.error(
      "[ragatlive] alert dispatch idempotency check failed",
      (error as Error).message,
    );
    return memClaimAlertDispatch(key);
  }
}

export async function markDonorAlert(
  requestId: string,
  phone: string,
  ok: boolean,
  error?: string,
  messageId?: string | null,
  channel?: DonorAlertChannel,
  retry?: boolean,
): Promise<void> {
  if (!(await ready())) {
    memMarkDonorAlert(requestId, phone, ok, error, messageId, channel, retry);
    return;
  }
  await getPool().query(
    `UPDATE donor_alerts
        SET status = $3::varchar,
            error = $4,
            message_id = COALESCE($5, message_id),
            channel = COALESCE($6, channel),
            -- A successful (re)send supersedes any stale failed delivery status
            -- reported by Meta for the previous attempt. Telegram and Discord have
            -- no later delivery callback, so their send result is the final one.
            delivery_status = CASE
              WHEN $6::varchar IN ('TELEGRAM', 'DISCORD') AND $3::varchar = 'SENT' THEN 'sent'
              WHEN $6::varchar IN ('TELEGRAM', 'DISCORD') AND $3::varchar = 'FAILED' THEN 'failed'
              WHEN $3::varchar = 'SENT' THEN NULL
              ELSE delivery_status
            END,
            delivery_error = CASE
              WHEN $6::varchar IN ('TELEGRAM', 'DISCORD') AND $3::varchar = 'SENT' THEN NULL
              WHEN $6::varchar IN ('TELEGRAM', 'DISCORD') AND $3::varchar = 'FAILED' THEN $4::text
              WHEN $3::varchar = 'SENT' THEN NULL
              ELSE delivery_error
            END,
            delivery_updated_at = CASE
              WHEN $6::varchar IN ('TELEGRAM', 'DISCORD') THEN now()
              WHEN $3::varchar = 'SENT' THEN NULL
              ELSE delivery_updated_at
            END,
            retry_count = retry_count + CASE WHEN $7::boolean THEN 1 ELSE 0 END,
            last_retry_at = CASE WHEN $7::boolean THEN now() ELSE last_retry_at END,
            last_retry_error = CASE WHEN $7::boolean THEN $4::text ELSE last_retry_error END
      WHERE request_id = $1 AND phone = $2 AND ($6::varchar IS NULL OR channel = $6::varchar)`,
    [
      requestId,
      phone,
      ok ? "SENT" : "FAILED",
      error?.slice(0, 500) ?? null,
      messageId?.slice(0, 120) ?? null,
      channel ?? null,
      retry ?? false,
    ],
  );
}

/**
 * Record that a donor who received an alert has offered (or declined) to donate.
 * Returns true when an alert row existed for this (request, donor).
 */
export async function recordDonorResponse(
  requestId: string,
  phone: string,
  response: "OFFERED" | "DECLINED",
): Promise<boolean> {
  const normalized = normalizePhone(phone) ?? phone.trim();
  if (response === "OFFERED") {
    const donor = await getDonorByPhone(normalized).catch(() => null);
    if (donor && !isEligibleDonor(toEligibilityDonor(donor))) {
      return false;
    }
  }
  const inMemory = !(await ready());
  let wasOffered = false;
  let alertCreatedAt: Date | null = null;
  if (!inMemory) {
    const { rows: existing } = await getPool().query<{
      donor_response: string | null;
      created_at: Date;
    }>(
      `SELECT donor_response, created_at FROM donor_alerts WHERE request_id = $1::uuid AND phone = $2`,
      [requestId, normalized],
    );
    wasOffered = existing[0]?.donor_response === "OFFERED";
    alertCreatedAt = existing[0]?.created_at ?? null;
  }
  let ok = false;
  if (inMemory) {
    ok = memRecordDonorResponse(requestId, normalized, response);
  } else {
    const { rowCount } = await getPool().query(
      `UPDATE donor_alerts
          SET donor_response = $3::varchar,
              responded_at = now()
        WHERE request_id = $1::uuid AND phone = $2`,
      [requestId, normalized, response],
    );
    ok = (rowCount ?? 0) > 0;
  }
  if (ok && response === "OFFERED" && !inMemory && !wasOffered) {
    await recordDonorOffer(normalized).catch(() => undefined);
    if (alertCreatedAt) {
      const ms = Date.now() - new Date(alertCreatedAt).getTime();
      await getPool()
        .query(
          `UPDATE donors
              SET response_time_ms = $2,
                  response_count = COALESCE(response_count, 0) + 1,
                  avg_response_time_ms =
                    (COALESCE(avg_response_time_ms, 0) * COALESCE(response_count, 0) + $2)
                    / (COALESCE(response_count, 0) + 1)
            WHERE phone = $1 OR wa_id = $1`,
          [normalized, ms],
        )
        .catch(() => undefined);
    }
  }
  return ok;
}

/**
 * Record a donor's check-in at the hospital ("at hospital" or "donated").
 * Returns true when an alert row existed for this (request, donor).
 */
export async function recordDonorCheckIn(
  requestId: string,
  phone: string,
  status: "AT_HOSPITAL" | "DONATED",
  proofFileName: string | null = null,
): Promise<boolean> {
  const normalized = normalizePhone(phone) ?? phone.trim();
  if (!(await ready())) {
    return memRecordDonorCheckIn(requestId, normalized, status, proofFileName);
  }
  const donorResponse = status === "DONATED" ? "OFFERED" : null;
  const { rowCount } = await getPool().query(
    `INSERT INTO donor_alerts (id, request_id, phone, status, donor_response, responded_at, checked_in_at, check_in_proof_file_name)
     VALUES ($4::uuid, $1::uuid, $2, 'SENT', $5, CASE WHEN $5 IS NOT NULL THEN now() ELSE NULL END, now(), $3)
     ON CONFLICT (request_id, phone) DO UPDATE SET
       checked_in_at = COALESCE(donor_alerts.checked_in_at, now()),
       check_in_proof_file_name = COALESCE($3, donor_alerts.check_in_proof_file_name),
       donor_response = COALESCE(donor_alerts.donor_response, $5),
       responded_at = COALESCE(donor_alerts.responded_at, CASE WHEN $5 IS NOT NULL THEN now() ELSE NULL END)
     RETURNING id`,
    [requestId, normalized, proofFileName, makeId(), donorResponse],
  );
  return (rowCount ?? 0) > 0;
}


export async function markDonorAlertPendingConfirmation(
  requestId: string,
  phone: string,
): Promise<void> {
  const normalized = normalizePhone(phone) ?? phone.trim();
  if (!(await ready())) {
    memMarkDonorAlertPendingConfirmation(requestId, normalized);
    return;
  }
  await getPool().query(
    `UPDATE donor_alerts
        SET donor_response = 'PENDING',
            responded_at = now()
      WHERE request_id = $1::uuid AND phone = $2`,
    [requestId, normalized],
  );
}

export async function getLatestPendingConfirmationAlertForDonor(
  phone: string,
): Promise<{
  requestId: string;
  phone: string;
  messageId: string | null;
  shortCode: string;
  requesterWaId: string | null;
  contactPhone: string;
  bloodGroup: BloodGroup;
  hospitalName: string;
  city: string;
} | null> {
  const normalized = normalizePhone(phone) ?? phone.trim();
  if (!(await ready())) {
    return memGetLatestPendingConfirmationAlertForDonor(normalized);
  }
  const { rows } = await getPool().query<{
    request_id: string;
    phone: string;
    message_id: string | null;
    short_code: string;
    requester_wa_id: string | null;
    contact_phone: string;
    blood_group: BloodGroup;
    hospital_name: string;
    city: string;
  }>(
    `SELECT da.request_id, da.phone, da.message_id,
            r.short_code, r.requester_wa_id, r.contact_phone, r.blood_group,
            r.hospital_name, r.city
       FROM donor_alerts da
       JOIN requests r ON r.id = da.request_id
      WHERE (da.phone = $1 OR da.phone IN (SELECT phone FROM donors WHERE wa_id = $1))
        AND da.donor_response = 'PENDING'
        AND r.status = 'ACTIVE'
        AND r.expires_at > now()
      ORDER BY da.created_at DESC
      LIMIT 1`,
    [normalized],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    requestId: row.request_id,
    phone: row.phone,
    messageId: row.message_id,
    shortCode: row.short_code,
    requesterWaId: row.requester_wa_id,
    contactPhone: row.contact_phone,
    bloodGroup: row.blood_group,
    hospitalName: row.hospital_name,
    city: row.city,
  };
}

/**
 * Find the alert (and its request) a donor is responding to, by the Meta
 * message id of the alert we sent them. Returns null when we never sent that
 * message (or it has expired).
 */
export async function getDonorAlertByMessageId(
  messageId: string,
): Promise<{ requestId: string; phone: string } | null> {
  if (!(await ready())) return memGetDonorAlertByMessageId(messageId);
  const { rows } = await getPool().query<{ request_id: string; phone: string }>(
    `SELECT request_id, phone
       FROM donor_alerts
      WHERE message_id = $1
      LIMIT 1`,
    [messageId],
  );
  const row = rows[0];
  if (!row) return null;
  return { requestId: row.request_id, phone: row.phone };
}

/**
 * The most recent alert for a donor that is still on an ACTIVE request, used
 * when a donor replies without quoting the original alert message.
 */
export async function getLatestActiveAlertForDonor(
  phone: string,
): Promise<{
  requestId: string;
  phone: string;
  messageId: string | null;
  shortCode: string;
  requesterWaId: string | null;
  contactPhone: string;
  bloodGroup: string;
  hospitalName: string;
  city: string;
} | null> {
  const normalized = normalizePhone(phone) ?? phone.trim();
  if (!(await ready())) return memGetLatestActiveAlertForDonor(normalized);
  const { rows } = await getPool().query<{
    request_id: string;
    phone: string;
    message_id: string | null;
    short_code: string;
    requester_wa_id: string | null;
    contact_phone: string;
    blood_group: string;
    hospital_name: string;
    city: string;
  }>(
    `SELECT da.request_id, da.phone, da.message_id,
            br.short_code, br.requester_wa_id, br.contact_phone,
            br.blood_group, br.hospital_name, br.city
       FROM donor_alerts da
       JOIN blood_requests br ON br.id = da.request_id
       LEFT JOIN donors d ON d.phone = da.phone
      -- A Telegram donor replies from a chat id, not from their phone, so the
      -- donor row's wa_id has to match too.
      WHERE (da.phone = $1 OR d.wa_id = $1)
        AND br.status = 'ACTIVE'
        AND br.expires_at > now()
      ORDER BY da.created_at DESC
      LIMIT 1`,
    [normalized],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    requestId: row.request_id,
    phone: row.phone,
    messageId: row.message_id,
    shortCode: row.short_code,
    requesterWaId: row.requester_wa_id,
    contactPhone: row.contact_phone,
    bloodGroup: row.blood_group,
    hospitalName: row.hospital_name,
    city: row.city,
  };
}

/**
 * Donors who offered to donate for a request, oldest first.
 */
export async function listDonorResponses(
  requestId: string,
): Promise<Array<{ phone: string; respondedAt: string | null }>> {
  if (!(await ready())) return memListDonorResponses(requestId);
  const { rows } = await getPool().query<{
    phone: string;
    responded_at: Date | null;
  }>(
    `SELECT phone, responded_at
       FROM donor_alerts
      WHERE request_id = $1::uuid
        AND donor_response = 'OFFERED'
      ORDER BY responded_at ASC NULLS LAST`,
    [requestId],
  );
  return rows.map((row) => ({
    phone: row.phone,
    respondedAt: row.responded_at ? row.responded_at.toISOString() : null,
  }));
}

/**
 * Count of donors who offered to donate for a request.
 */
export async function countDonorResponses(requestId: string): Promise<number> {
  if (!(await ready())) return memCountDonorResponses(requestId);
  const { rows } = await getPool().query<{ count: string }>(
    `SELECT count(*)::text AS count
       FROM donor_alerts
      WHERE request_id = $1::uuid
        AND donor_response = 'OFFERED'`,
    [requestId],
  );
  return Number(rows[0]?.count ?? 0);
}

/**
 * Fetch a blood request by its primary key.
 */
export async function recordWhatsAppDelivery(input: {
  messageId: string;
  status: string;
  error: string | null;
  occurredAt: string;
}): Promise<boolean> {
  if (!(await ready())) return memRecordWhatsAppDelivery(input);
  const { rowCount } = await getPool().query(
    `UPDATE donor_alerts
        SET delivery_status = $2::varchar,
            delivery_error = $3,
            delivery_updated_at = $4::timestamptz
      WHERE message_id = $1
        AND (delivery_updated_at IS NULL OR delivery_updated_at <= $4::timestamptz)`,
    [
      input.messageId,
      input.status.slice(0, 12),
      input.error?.slice(0, 160) ?? null,
      input.occurredAt,
    ],
  );
  return (rowCount ?? 0) > 0;
}

export interface ChannelDeliveryCounts {
  tracked: number;
  sent: number;
  failed: number;
  pending: number;
}

export interface AlertDeliverySummary {
  tracked: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  /** Accepted by Meta but no status callback has arrived yet. */
  pending: number;
  lastFailure: { error: string | null; at: string } | null;
  /** Per-channel counts for request status views. */
  byChannel?: Partial<Record<DonorAlertChannel, ChannelDeliveryCounts>>;
}

/**
 * Delivery counts for `/api/health`, so an operator can see a rejected template
 * alert without reading the database. Aggregate only: no phone number, message
 * body or message id leaves this function.
 */
export async function getAlertDeliverySummary(): Promise<AlertDeliverySummary> {
  if (!(await ready())) return memGetAlertDeliverySummary();
  const { rows } = await getPool().query<{
    tracked: string;
    sent: string;
    delivered: string;
    read: string;
    failed: string;
    pending: string;
    last_failure_error: string | null;
    last_failure_at: Date | null;
  }>(
    `SELECT
       count(*) FILTER (WHERE message_id IS NOT NULL)::text AS tracked,
       count(*) FILTER (WHERE delivery_status = 'sent')::text AS sent,
       count(*) FILTER (WHERE delivery_status = 'delivered')::text AS delivered,
       count(*) FILTER (WHERE delivery_status = 'read')::text AS read,
       count(*) FILTER (WHERE delivery_status = 'failed')::text AS failed,
       count(*) FILTER (WHERE message_id IS NOT NULL AND delivery_status IS NULL)::text AS pending,
       (SELECT delivery_error FROM donor_alerts
         WHERE delivery_status = 'failed'
         ORDER BY delivery_updated_at DESC NULLS LAST LIMIT 1) AS last_failure_error,
       (SELECT delivery_updated_at FROM donor_alerts
         WHERE delivery_status = 'failed'
         ORDER BY delivery_updated_at DESC NULLS LAST LIMIT 1) AS last_failure_at
     FROM donor_alerts`,
  );
  const row = rows[0];
  return {
    tracked: Number(row?.tracked ?? 0),
    sent: Number(row?.sent ?? 0),
    delivered: Number(row?.delivered ?? 0),
    read: Number(row?.read ?? 0),
    failed: Number(row?.failed ?? 0),
    pending: Number(row?.pending ?? 0),
    lastFailure:
      row?.last_failure_at
        ? {
            error: row.last_failure_error,
            at: iso(row.last_failure_at),
          }
        : null,
  };
}

/**
 * Per-request delivery counts, so a requester can see whether donor alerts
 * actually went out.
 */
export async function getRequestAlertDelivery(
  requestId: string,
): Promise<AlertDeliverySummary> {
  if (!(await ready())) return memGetRequestAlertDelivery(requestId);
  const { rows } = await getPool().query<{
    tracked: string;
    sent: string;
    delivered: string;
    read: string;
    failed: string;
    pending: string;
    last_failure_error: string | null;
    last_failure_at: Date | null;
  }>(
    `SELECT
       count(*) FILTER (WHERE message_id IS NOT NULL)::text AS tracked,
       count(*) FILTER (WHERE delivery_status = 'sent')::text AS sent,
       count(*) FILTER (WHERE delivery_status = 'delivered')::text AS delivered,
       count(*) FILTER (WHERE delivery_status = 'read')::text AS read,
       count(*) FILTER (WHERE status = 'FAILED')::text AS failed,
       count(*) FILTER (WHERE message_id IS NOT NULL AND delivery_status IS NULL)::text AS pending
     FROM donor_alerts
     WHERE request_id = $1::uuid`,
    [requestId],
  );
  const row = rows[0];
  const { rows: channelRows } = await getPool().query<{
    channel: DonorAlertChannel;
    tracked: string;
    sent: string;
    failed: string;
    pending: string;
  }>(
    `SELECT channel,
       count(*) FILTER (WHERE message_id IS NOT NULL)::text AS tracked,
       count(*) FILTER (WHERE delivery_status = 'sent')::text AS sent,
       count(*) FILTER (WHERE status = 'FAILED' OR delivery_status = 'failed')::text AS failed,
       count(*) FILTER (WHERE message_id IS NOT NULL AND delivery_status IS NULL)::text AS pending
     FROM donor_alerts
     WHERE request_id = $1::uuid
     GROUP BY channel`,
    [requestId],
  );
  const byChannel: Partial<Record<DonorAlertChannel, ChannelDeliveryCounts>> = {};
  for (const c of channelRows) {
    byChannel[c.channel] = {
      tracked: Number(c.tracked ?? 0),
      sent: Number(c.sent ?? 0),
      failed: Number(c.failed ?? 0),
      pending: Number(c.pending ?? 0),
    };
  }
  return {
    tracked: Number(row?.tracked ?? 0),
    sent: Number(row?.sent ?? 0),
    delivered: Number(row?.delivered ?? 0),
    read: Number(row?.read ?? 0),
    failed: Number(row?.failed ?? 0),
    pending: Number(row?.pending ?? 0),
    lastFailure: null,
    byChannel,
  };
}


export interface DonorAlertDelivery {
  requestId: string;
  shortCode: string | null;
  requestStatus: string | null;
  phone: string;
  channel: DonorAlertChannel;
  status: string | null;
  error: string | null;
  deliveryStatus: string | null;
  deliveryError: string | null;
  retryCount: number;
  lastRetryError: string | null;
  createdAt: string;
}

export interface FailedDonorAlert {
  requestId: string;
  shortCode: string | null;
  requestStatus: string | null;
  phone: string;
  channel: DonorAlertChannel;
  error: string | null;
  deliveryStatus: string | null;
  deliveryError: string | null;
  retryCount: number;
  lastRetryError: string | null;
  createdAt: string;
}

/** Failed donor alerts joined to their request, for an operator view. */
export async function listFailedDonorAlerts(
  limit = 50,
  filters?: {
    channel?: DonorAlertChannel | "ALL";
    from?: string;
    to?: string;
    state?: "all" | "failed" | "retryable";
  },
): Promise<FailedDonorAlert[]> {
  if (!(await ready()))
    return memListFailedDonorAlerts(limit, filters);
  const { rows } = await getPool().query<{
    request_id: string;
    short_code: string | null;
    request_status: string | null;
    phone: string;
    channel: DonorAlertChannel;
    error: string | null;
    delivery_status: string | null;
    delivery_error: string | null;
    retry_count: number;
    last_retry_error: string | null;
    created_at: Date;
  }>(
    `SELECT da.request_id,
            br.short_code,
            br.status AS request_status,
            da.phone,
            da.channel,
            da.error,
            da.delivery_status,
            da.delivery_error,
            da.retry_count,
            da.last_retry_error,
            da.created_at
       FROM donor_alerts da
       LEFT JOIN blood_requests br ON br.id = da.request_id
      WHERE (da.status = 'FAILED' OR da.delivery_status = 'failed')
        AND ($2::varchar IS NULL OR da.channel = $2::varchar)
        AND ($3::timestamptz IS NULL OR da.created_at >= $3::timestamptz)
        AND ($4::timestamptz IS NULL OR da.created_at <= $4::timestamptz)
        AND (
              $5::boolean IS NOT TRUE OR
              (br.status = 'ACTIVE' AND br.expires_at > now() AND da.retry_count < $6::integer)
            )
      ORDER BY da.created_at DESC
      LIMIT $1`,
    [
      limit,
      filters?.channel && filters.channel !== "ALL" ? filters.channel : null,
      filters?.from || null,
      filters?.to || null,
      filters?.state === "retryable",
      Number(process.env.DONOR_ALERT_RETRY_LIMIT ?? 3),
    ],
  );
  return rows.map((row) => ({
    requestId: row.request_id,
    shortCode: row.short_code,
    requestStatus: row.request_status,
    phone: row.phone,
    channel: row.channel,
    error: row.error,
    deliveryStatus: row.delivery_status,
    deliveryError: row.delivery_error,
    retryCount: row.retry_count,
    lastRetryError: row.last_retry_error,
    createdAt: iso(row.created_at),
  }));
}

/** All donor alert deliveries, for an operator dashboard. */
export async function listDonorAlerts(
  limit = 100,
  filters?: {
    channel?: DonorAlertChannel | "ALL";
    status?: "ALL" | "SENT" | "FAILED" | "PENDING";
    from?: string;
    to?: string;
  },
): Promise<DonorAlertDelivery[]> {
  if (!(await ready())) return memListDonorAlerts(limit, filters);
  const { rows } = await getPool().query<{
    request_id: string;
    short_code: string | null;
    request_status: string | null;
    phone: string;
    channel: DonorAlertChannel;
    status: string | null;
    error: string | null;
    delivery_status: string | null;
    delivery_error: string | null;
    retry_count: number;
    last_retry_error: string | null;
    created_at: Date;
  }>(
    `SELECT da.request_id,
            br.short_code,
            br.status AS request_status,
            da.phone,
            da.channel,
            da.status,
            da.error,
            da.delivery_status,
            da.delivery_error,
            da.retry_count,
            da.last_retry_error,
            da.created_at
       FROM donor_alerts da
       LEFT JOIN blood_requests br ON br.id = da.request_id
      WHERE ($2::varchar IS NULL OR da.channel = $2::varchar)
        AND ($3::varchar IS NULL OR da.status = $3::varchar)
        AND ($4::timestamptz IS NULL OR da.created_at >= $4::timestamptz)
        AND ($5::timestamptz IS NULL OR da.created_at <= $5::timestamptz)
      ORDER BY da.created_at DESC
      LIMIT $1`,
    [
      limit,
      filters?.channel && filters.channel !== "ALL" ? filters.channel : null,
      filters?.status && filters.status !== "ALL" ? filters.status : null,
      filters?.from || null,
      filters?.to || null,
    ],
  );
  return rows.map((row) => ({
    requestId: row.request_id,
    shortCode: row.short_code,
    requestStatus: row.request_status,
    phone: row.phone,
    channel: row.channel,
    status: row.status,
    error: row.error,
    deliveryStatus: row.delivery_status,
    deliveryError: row.delivery_error,
    retryCount: row.retry_count,
    lastRetryError: row.last_retry_error,
    createdAt: iso(row.created_at),
  }));
}

export const listAllDonorAlerts = listDonorAlerts;
export const listDeliveryAlerts = listDonorAlerts;

/** Failed alerts for still-active requests, so they can be retried. */
export async function listRetryableDonorAlerts(
  limit = 50,
): Promise<Array<{
  requestId: string;
  shortCode: string;
  phone: string;
  waId: string | null;
  discordUserId: string | null;
  bloodGroup: string;
  component?: string;
  unitsNeeded: number;
  hospitalName: string;
  city: string;
  district: string;
  origin: string;
  channel: DonorAlertChannel;
}>> {
  if (!(await ready())) return memListRetryableDonorAlerts(limit);
  const { rows } = await getPool().query<{
    request_id: string;
    short_code: string;
    phone: string;
    wa_id: string | null;
    discord_user_id: string | null;
    blood_group: string;
    component: string | null;
    units_needed: number;
    hospital_name: string;
    city: string;
    district: string;
    channel: DonorAlertChannel;
  }>(
    `SELECT da.request_id,
            br.short_code,
            da.phone,
            d.wa_id,
            d.discord_user_id,
            br.blood_group,
            br.component,
            br.units_needed,
            br.hospital_name,
            br.city,
            br.district,
            da.channel
       FROM donor_alerts da
       JOIN blood_requests br ON br.id = da.request_id
       LEFT JOIN donors d ON d.phone = da.phone
      WHERE br.status = 'ACTIVE'
        AND br.expires_at > now()
        AND (da.status = 'FAILED' OR da.delivery_status = 'failed')
        AND da.retry_count < $2
      ORDER BY da.created_at ASC
      LIMIT $1`,
    [limit, Number(process.env.DONOR_ALERT_RETRY_LIMIT ?? 3)],
  );
  return rows.map((row) => ({
    requestId: row.request_id,
    shortCode: row.short_code,
    phone: row.phone,
    waId: row.wa_id,
    discordUserId: row.discord_user_id,
    bloodGroup: row.blood_group,
    component: row.component ?? "WHOLE_BLOOD",
    unitsNeeded: row.units_needed,
    hospitalName: row.hospital_name,
    city: row.city,
    district: row.district,
    origin: "",
    channel: row.channel,
  }));
}

// --- Abuse reports ---------------------------------------------------------

