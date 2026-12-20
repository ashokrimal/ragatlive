import { COMPATIBLE_DONORS as COMPATIBLE_GROUPS } from "@/shared/blood-logic";
import {
  DONOR_FRESHNESS,
  DONOR_REENGAGEMENT,
} from "@/server/donor-freshness";
import type { AvailabilitySchedule } from "@/shared/availability";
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
import { getActiveCountryPack } from "@/data/countries";
import { makeDonorCode, makeId, makeShortCode, normalizePhone } from "@/shared/utils";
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
  memGetDonorByCode,
  memGetDonorById,
  memGetDonorByPhone,
  memGetDonorByDiscordId,
  memGetDonorByTelegramId,
  memSetDonorDiscordId,
  memSetDonorTelegramIdByCode,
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
  memConfirmDonorEligibility,
  memMarkDonorDonated,
  memMarkDonorDonatedById,
  memCreateNoShowDispute,
  memListNoShowDisputes,
  memResolveNoShowDispute,
  memRecordDonorOffer,
  memRecordDonorFulfillment,
  memRecordDonorNoShow,
  memRecordDonorCooldownViolation,
  memMarkDonorPhoneVerified,
  memMarkDonorEmailAlert,
  memOptOutDonorEmail,
  memSuppressDonorEmail,
  memRecordAbuseReport,
  memRecordDonorResponse,
  memRecordWhatsAppDelivery,
  memRegisterDonor,
  memDeactivateStaleDonors,
  memListReengagementCandidates,
  memMarkDonorReengagementSent,
  memSetDonorVisibility,
  memSetDonorVisibilityById,
  memSaveSession,
  memSetDonorAvailability,
  memSetDonorAvailabilityById,
  memSetDonorTelegramId,
  memSetRequestStatus,
  memUpdateDonorAlertPreferences,
  memUpdateDonorAlertPreferencesById,
} from "../memory";

export async function listDonors(): Promise<Donor[]> {
  if (!(await ready())) return memListDonors();
  const { rows } = await getPool().query<DonorRow>(
    `SELECT * FROM donors ORDER BY created_at DESC`,
  );
  return rows.map(mapDonor);
}

export interface RegisterDonorInput {
  name: string;
  bloodGroup: BloodGroup;
  phone: string;
  city: string;
  district: string;
  waId?: string | null;
  discordUserId?: string | null;
  telegramUserId?: string | null;
  email?: string | null;
  emailOptIn?: boolean;
  whatsappOptIn?: boolean;
  smsOptIn?: boolean;
  voiceOptIn?: boolean;
  predictiveOptIn?: boolean;
  alertsPaused?: boolean;
  dailyAlertCap?: number | null;
  quietHoursStart?: number | null;
  quietHoursEnd?: number | null;
  lastDonatedAt?: string | null;
  locationConsent?: boolean;
  locationLat?: number | null;
  alertPlatform?: Donor["alertPlatform"];
  locationLng?: number | null;
  publicListed?: boolean;
  phoneVerified?: boolean;
  emailVerified?: boolean;
  countryCode?: string;
}

export async function registerDonor(
  input: RegisterDonorInput,
): Promise<Donor> {
  if (!(await ready())) return memRegisterDonor(input);
  const name = input.name.trim();
  const hasLastDonated = input.lastDonatedAt !== undefined;
  const hasEmail = input.email !== undefined;
  const hasEmailOptIn = input.emailOptIn !== undefined;
  const hasWhatsappOptIn = input.whatsappOptIn !== undefined;
  const hasSmsOptIn = input.smsOptIn !== undefined;
  const hasVoiceOptIn = input.voiceOptIn !== undefined;
  const normalizedEmail = input.email ? input.email.trim().toLowerCase() : null;
  const emailOptIn = Boolean(input.emailOptIn && normalizedEmail);
  const whatsappOptIn = input.whatsappOptIn ?? true;
  const smsOptIn = input.smsOptIn ?? false;
  const now = new Date().toISOString();

  const consent = Boolean(input.locationConsent);
  const lat = consent && typeof input.locationLat === "number" ? input.locationLat : null;
  const lng = consent && typeof input.locationLng === "number" ? input.locationLng : null;
  const hasLocation = input.locationConsent !== undefined;
  const phoneVerified = input.phoneVerified === true;
  const emailVerified = input.emailVerified === true;
  const verified = phoneVerified || emailVerified;
  // Public listing is only allowed for a verified donor. An unverified request
  // is stored as false instead of being rejected, so the donor row is still
  // created and can be listed after verification.
  const insertPublicListed = input.publicListed === true && verified;
  const hasPublicListed = input.publicListed !== undefined;

  const { rows } = await getPool().query<DonorRow>(
    `INSERT INTO donors (
       id, name, blood_group, phone, wa_id, email, email_opt_in, whatsapp_opt_in,
       city, district, is_available, last_donated_at, created_at,
       location_consent, location_lat, location_lng, public_listed, phone_verified_at,
       email_verified_at, discord_user_id, telegram_user_id, donor_code, country_code
     ) VALUES ($1, COALESCE(NULLIF($2::text, ''), 'Volunteer donor'), $3, $4, $5, $6, $7, $8, $9, $10, true, $11, $12, $13, $14, $15, $16, CASE WHEN $23 THEN now() ELSE NULL END, CASE WHEN $24 THEN now() ELSE NULL END, $25, $26, $27, $28)
     ON CONFLICT (phone) DO UPDATE SET
       name = CASE WHEN $2::text <> '' THEN EXCLUDED.name ELSE donors.name END,
       blood_group = EXCLUDED.blood_group,
       city = EXCLUDED.city,
       district = EXCLUDED.district,
       wa_id = CASE
         WHEN donors.wa_id IS NULL OR donors.wa_id LIKE 'web:%'
         THEN COALESCE(EXCLUDED.wa_id, donors.wa_id)
         ELSE donors.wa_id
       END,
       donor_code = COALESCE(donors.donor_code, EXCLUDED.donor_code),
       country_code = COALESCE(EXCLUDED.country_code, donors.country_code),
       discord_user_id = COALESCE(EXCLUDED.discord_user_id, donors.discord_user_id),
       telegram_user_id = COALESCE(EXCLUDED.telegram_user_id, donors.telegram_user_id),
       email = CASE WHEN $17 THEN EXCLUDED.email ELSE donors.email END,
       email_opt_in = CASE WHEN $18 THEN EXCLUDED.email_opt_in ELSE donors.email_opt_in END,
       whatsapp_opt_in = CASE WHEN $19 THEN EXCLUDED.whatsapp_opt_in ELSE donors.whatsapp_opt_in END,
       is_available = true,
       last_confirmed_at = now(),
       last_donated_at = CASE WHEN $20 THEN EXCLUDED.last_donated_at ELSE donors.last_donated_at END,
       location_consent = CASE WHEN $21 THEN EXCLUDED.location_consent ELSE donors.location_consent END,
       location_lat = CASE WHEN $21 THEN EXCLUDED.location_lat ELSE donors.location_lat END,
       location_lng = CASE WHEN $21 THEN EXCLUDED.location_lng ELSE donors.location_lng END,
       public_listed = CASE WHEN $22 THEN CASE WHEN ($23 OR $24 OR donors.phone_verified_at IS NOT NULL OR donors.email_verified_at IS NOT NULL) THEN EXCLUDED.public_listed ELSE false END ELSE donors.public_listed END,
       phone_verified_at = CASE WHEN $23 THEN now() ELSE donors.phone_verified_at END,
       email_verified_at = CASE WHEN $24 THEN now() ELSE donors.email_verified_at END
     RETURNING *`,
    [
      makeId(),
      name,
      input.bloodGroup,
      input.phone,
      input.waId ?? input.phone,
      normalizedEmail,
      emailOptIn,
      whatsappOptIn,
      input.city,
      input.district,
      input.lastDonatedAt ?? null,
      now,
      consent,
      lat,
      lng,
      insertPublicListed,
      hasEmail,
      hasEmailOptIn,
      hasWhatsappOptIn,
      hasLastDonated,
      hasLocation,
      hasPublicListed,
      phoneVerified,
      emailVerified,
      input.discordUserId ?? null,
      input.telegramUserId ?? null,
      makeDonorCode(),
      input.countryCode ?? getActiveCountryPack().code,
    ],
  );
  if (input.alertPlatform !== undefined) {
    await getPool().query(
      `UPDATE donors SET alert_platform = $1 WHERE id = $2::uuid`,
      [input.alertPlatform, rows[0].id],
    );
  }
  if (input.smsOptIn !== undefined) {
    await getPool().query(
      `UPDATE donors SET sms_opt_in = $1 WHERE id = $2::uuid`,
      [input.smsOptIn, rows[0].id],
    );
  }
  if (input.voiceOptIn !== undefined) {
    await getPool().query(
      `UPDATE donors SET voice_opt_in = $1 WHERE id = $2::uuid`,
      [input.voiceOptIn, rows[0].id],
    );
  }
  if (input.alertsPaused !== undefined) {
    await getPool().query(
      `UPDATE donors SET alerts_paused = $1 WHERE id = $2::uuid`,
      [input.alertsPaused, rows[0].id],
    );
  }
  if (input.dailyAlertCap !== undefined) {
    await getPool().query(
      `UPDATE donors SET daily_alert_cap = $1 WHERE id = $2::uuid`,
      [input.dailyAlertCap, rows[0].id],
    );
  }
  if (input.quietHoursStart !== undefined) {
    await getPool().query(
      `UPDATE donors SET quiet_hours_start = $1 WHERE id = $2::uuid`,
      [input.quietHoursStart, rows[0].id],
    );
  }
  if (input.quietHoursEnd !== undefined) {
    await getPool().query(
      `UPDATE donors SET quiet_hours_end = $1 WHERE id = $2::uuid`,
      [input.quietHoursEnd, rows[0].id],
    );
  }
  if (input.predictiveOptIn !== undefined) {
    await getPool().query(
      `UPDATE donors SET predictive_opt_in = $1 WHERE id = $2::uuid`,
      [input.predictiveOptIn, rows[0].id],
    );
  }
  const refreshed = await getDonorById(rows[0].id);
  if (refreshed) return refreshed;
  return mapDonor(rows[0]);
}

/**
 * Keep the donor's verified state in step with the phone OTP. Called when a
 * donor claims a device or registers after a code, so the badge and the public
 * directory rule do not need a second lookup.
 */
export async function markDonorPhoneVerified(phone: string): Promise<void> {
  if (!(await ready())) return memMarkDonorPhoneVerified(phone);
  await getPool().query(
    `UPDATE donors
        SET phone_verified_at = now()
      WHERE (phone = $1 OR wa_id = $1)
        AND phone_verified_at IS NULL`,
    [phone],
  );
}

export async function getDonorByPhone(phone: string): Promise<Donor | null> {
  const normalized = normalizePhone(phone) ?? phone.trim();
  if (!(await ready())) return memGetDonorByPhone(normalized);
  const { rows } = await getPool().query<DonorRow>(
    `SELECT * FROM donors WHERE phone = $1 OR wa_id = $1 LIMIT 1`,
    [normalized],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

export async function getDonorByCode(code: string): Promise<Donor | null> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;
  if (!(await ready())) return memGetDonorByCode(normalized);
  const { rows } = await getPool().query<DonorRow>(
    `SELECT * FROM donors WHERE upper(donor_code) = $1 LIMIT 1`,
    [normalized],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

export async function setDonorDiscordId(
  code: string,
  discordUserId: string,
): Promise<Donor | null> {
  const normalized = code.trim().toUpperCase();
  if (!(await ready())) return memSetDonorDiscordId(normalized, discordUserId);
  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET discord_user_id = $2,
            last_confirmed_at = now()
      WHERE upper(donor_code) = $1
      RETURNING *`,
    [normalized, discordUserId],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

export async function setDonorTelegramIdByCode(
  code: string,
  telegramUserId: string,
): Promise<Donor | null> {
  const normalized = code.trim().toUpperCase();
  if (!(await ready())) return memSetDonorTelegramIdByCode(normalized, telegramUserId);
  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET telegram_user_id = $2,
            last_confirmed_at = now()
      WHERE upper(donor_code) = $1
      RETURNING *`,
    [normalized, telegramUserId],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

export async function getDonorByDiscordId(userId: string): Promise<Donor | null> {
  if (!(await ready())) return memGetDonorByDiscordId(userId);
  const { rows } = await getPool().query<DonorRow>(
    `SELECT * FROM donors WHERE discord_user_id = $1 LIMIT 1`,
    [userId],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

export async function getDonorByTelegramId(userId: string): Promise<Donor | null> {
  if (!(await ready())) return memGetDonorByTelegramId(userId);
  const { rows } = await getPool().query<DonorRow>(
    `SELECT * FROM donors WHERE telegram_user_id = $1 LIMIT 1`,
    [userId],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

export async function setDonorAvailability(
  phone: string,
  isAvailable: boolean,
): Promise<Donor | null> {
  if (!(await ready())) return memSetDonorAvailability(phone, isAvailable);
  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET is_available = $2,
            last_confirmed_at = CASE WHEN $2 THEN now() ELSE last_confirmed_at END
      WHERE phone = $1 OR wa_id = $1
      RETURNING *`,
    [phone, isAvailable],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

export async function setDonorTelegramId(
  phone: string,
  telegramUserId: string,
): Promise<Donor | null> {
  if (!(await ready())) return memSetDonorTelegramId(phone, telegramUserId);
  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET telegram_user_id = $2,
            last_confirmed_at = now()
      WHERE phone = $1 OR wa_id = $1
      RETURNING *`,
    [phone, telegramUserId],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

export async function getDonorById(id: string): Promise<Donor | null> {
  if (!(await ready())) return memGetDonorById(id);
  const { rows } = await getPool().query<DonorRow>(
    `SELECT * FROM donors WHERE id = $1::uuid LIMIT 1`,
    [id],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

export async function setDonorVisibility(
  phone: string,
  publicListed: boolean,
): Promise<Donor | null> {
  if (!(await ready())) return memSetDonorVisibility(phone, publicListed);
  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET public_listed = $2,
            visibility_prompted_at = now()
      WHERE phone = $1 OR wa_id = $1
      RETURNING *`,
    [phone, publicListed],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

/** Switch off donors who have not confirmed availability for a year. */
export async function deactivateStaleDonors(
  now: Date = new Date(),
): Promise<number> {
  if (!(await ready())) return memDeactivateStaleDonors(now);
  const { rowCount } = await getPool().query(
    `UPDATE donors
        SET is_available = false
      WHERE is_available
        AND last_confirmed_at < $1::timestamptz - ($2::int * interval '1 day')`,
    [now.toISOString(), DONOR_FRESHNESS.deactivateAfterDays],
  );
  return rowCount ?? 0;
}

export type ReengagementChannel = "WHATSAPP" | "TELEGRAM" | "DISCORD";

export interface ReengagementCandidate {
  phone: string;
  waId: string | null;
  telegramUserId: string | null;
  discordUserId: string | null;
  channels: ReengagementChannel[];
}

/**
 * Donors due for one re-engagement reminder: still available, not paused,
 * past the 90-day cooldown, not stale, outside quiet hours and not reminded
 * in the repeat window.
 */
export async function listReengagementCandidates(
  limit = 50,
  now: number = Date.now(),
): Promise<ReengagementCandidate[]> {
  if (limit <= 0) return [];
  if (!(await ready())) return memListReengagementCandidates(limit, now);
  const { rows } = await getPool().query<{
    phone: string;
    wa_id: string | null;
    telegram_user_id: string | null;
    discord_user_id: string | null;
    whatsapp_opt_in: boolean;
  }>(
    `SELECT phone, wa_id, telegram_user_id, discord_user_id, whatsapp_opt_in
       FROM donors
      WHERE is_available
        AND COALESCE(alerts_paused, false) = false
        AND last_confirmed_at <= $1::timestamptz - ($2::int * interval '1 day')
        AND last_confirmed_at > $1::timestamptz - ($3::int * interval '1 day')
        AND (last_donated_at IS NULL OR last_donated_at <= $1::timestamptz - ($4::int * interval '1 day'))
        AND (reengagement_sent_at IS NULL OR reengagement_sent_at <= $1::timestamptz - ($5::int * interval '1 day'))
        AND NOT (
              quiet_hours_start IS NOT NULL AND quiet_hours_end IS NOT NULL AND
              CASE WHEN quiet_hours_start < quiet_hours_end
                   THEN EXTRACT(HOUR FROM $1::timestamptz)::int >= quiet_hours_start AND EXTRACT(HOUR FROM $1::timestamptz)::int < quiet_hours_end
                   WHEN quiet_hours_start > quiet_hours_end
                   THEN EXTRACT(HOUR FROM $1::timestamptz)::int >= quiet_hours_start OR EXTRACT(HOUR FROM $1::timestamptz)::int < quiet_hours_end
                   ELSE false
              END
            )
        AND (whatsapp_opt_in OR telegram_user_id IS NOT NULL OR discord_user_id IS NOT NULL OR wa_id LIKE 'tg:%')
      ORDER BY last_confirmed_at ASC
      LIMIT $6`,
    [
      new Date(now).toISOString(),
      DONOR_REENGAGEMENT.afterDays,
      DONOR_FRESHNESS.alertAfterDays,
      DONOR_REENGAGEMENT.cooldownDays,
      DONOR_REENGAGEMENT.repeatAfterDays,
      Math.max(1, limit * 2),
    ],
  );
  const candidates: ReengagementCandidate[] = [];
  for (const row of rows) {
    const channels: ReengagementChannel[] = [];
    if (
      row.whatsapp_opt_in &&
      row.wa_id &&
      !row.wa_id.startsWith("tg:") &&
      !row.wa_id.startsWith("web:")
    ) {
      channels.push("WHATSAPP");
    }
    if (row.wa_id?.startsWith("tg:") || row.telegram_user_id) {
      channels.push("TELEGRAM");
    }
    if (row.discord_user_id) {
      channels.push("DISCORD");
    }
    if (channels.length === 0) continue;
    candidates.push({
      phone: row.phone,
      waId: row.wa_id,
      telegramUserId: row.telegram_user_id,
      discordUserId: row.discord_user_id,
      channels,
    });
    if (candidates.length >= limit) break;
  }
  return candidates;
}

export async function markDonorReengagementSent(
  phone: string,
  now: number = Date.now(),
): Promise<Donor | null> {
  if (!(await ready())) return memMarkDonorReengagementSent(phone, now);
  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET reengagement_sent_at = $2::timestamptz
      WHERE phone = $1 OR wa_id = $1
      RETURNING *`,
    [phone, new Date(now).toISOString()],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

export interface UpdateDonorAlertPreferencesInput {
  isAvailable?: boolean;
  email?: string | null;
  emailOptIn?: boolean;
  whatsappOptIn?: boolean;
  smsOptIn?: boolean;
  voiceOptIn?: boolean;
  predictiveOptIn?: boolean;
  alertsPaused?: boolean;
  dailyAlertCap?: number | null;
  quietHoursStart?: number | null;
  quietHoursEnd?: number | null;
  alertPlatform?: Donor["alertPlatform"];
  alertDistricts?: string[];
  alertBloodGroups?: string[];
  publicListed?: boolean;
  availabilitySchedule?: AvailabilitySchedule;
}

export async function updateDonorAlertPreferences(
  phone: string,
  prefs: UpdateDonorAlertPreferencesInput,
): Promise<Donor | null> {
  if (!(await ready())) return memUpdateDonorAlertPreferences(phone, prefs);
  const hasAvailable = prefs.isAvailable !== undefined;
  const hasEmail = prefs.email !== undefined;
  const hasEmailOptIn = prefs.emailOptIn !== undefined;
  const hasWhatsappOptIn = prefs.whatsappOptIn !== undefined;
  const hasAlertPlatform = prefs.alertPlatform !== undefined;
  const hasAlertDistricts = prefs.alertDistricts !== undefined;
  const hasAlertBloodGroups = prefs.alertBloodGroups !== undefined;
  const hasPublicListed = prefs.publicListed !== undefined;
  const hasSchedule = prefs.availabilitySchedule !== undefined;
  const normalizedEmail = prefs.email ? prefs.email.trim().toLowerCase() : null;

  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET is_available = CASE WHEN $2 THEN $3::boolean ELSE is_available END,
            email = CASE WHEN $4 THEN $5::varchar ELSE email END,
            email_opt_in = CASE WHEN $6 THEN $7::boolean ELSE email_opt_in END,
            whatsapp_opt_in = CASE WHEN $8 THEN $9::boolean ELSE whatsapp_opt_in END,
            alert_platform = CASE WHEN $10 THEN $11::varchar ELSE alert_platform END,
            alert_districts = CASE WHEN $12 THEN $13::text[] ELSE alert_districts END,
            alert_blood_groups = CASE WHEN $14 THEN $15::text[] ELSE alert_blood_groups END,
            public_listed = CASE WHEN $16 THEN $17::boolean ELSE public_listed END,
            availability_schedule = CASE WHEN $18 THEN $19::jsonb ELSE availability_schedule END,
            availability_updated_at = CASE WHEN $18 THEN now() ELSE availability_updated_at END,
            last_confirmed_at = now()
      WHERE phone = $1 OR wa_id = $1
      RETURNING *`,
    [
      phone,
      hasAvailable,
      Boolean(prefs.isAvailable),
      hasEmail,
      normalizedEmail,
      hasEmailOptIn,
      Boolean(prefs.emailOptIn),
      hasWhatsappOptIn,
      Boolean(prefs.whatsappOptIn),
      hasAlertPlatform,
      prefs.alertPlatform ?? null,
      hasAlertDistricts,
      prefs.alertDistricts ?? [],
      hasAlertBloodGroups,
      prefs.alertBloodGroups ?? [],
      hasPublicListed,
      Boolean(prefs.publicListed),
      hasSchedule,
      JSON.stringify(prefs.availabilitySchedule ?? []),
    ],
  );
  if (prefs.smsOptIn !== undefined) {
    await getPool().query(
      `UPDATE donors SET sms_opt_in = $1 WHERE phone = $2 OR wa_id = $2`,
      [prefs.smsOptIn, phone],
    );
  }
  if (prefs.voiceOptIn !== undefined) {
    await getPool().query(
      `UPDATE donors SET voice_opt_in = $1 WHERE phone = $2 OR wa_id = $2`,
      [prefs.voiceOptIn, phone],
    );
  }
  if (prefs.alertsPaused !== undefined) {
    await getPool().query(
      `UPDATE donors SET alerts_paused = $1 WHERE phone = $2 OR wa_id = $2`,
      [prefs.alertsPaused, phone],
    );
  }
  if (prefs.dailyAlertCap !== undefined) {
    await getPool().query(
      `UPDATE donors SET daily_alert_cap = $1 WHERE phone = $2 OR wa_id = $2`,
      [prefs.dailyAlertCap, phone],
    );
  }
  if (prefs.quietHoursStart !== undefined) {
    await getPool().query(
      `UPDATE donors SET quiet_hours_start = $1 WHERE phone = $2 OR wa_id = $2`,
      [prefs.quietHoursStart, phone],
    );
  }
  if (prefs.quietHoursEnd !== undefined) {
    await getPool().query(
      `UPDATE donors SET quiet_hours_end = $1 WHERE phone = $2 OR wa_id = $2`,
      [prefs.quietHoursEnd, phone],
    );
  }
  if (prefs.predictiveOptIn !== undefined) {
    await getPool().query(
      `UPDATE donors SET predictive_opt_in = $1 WHERE phone = $2 OR wa_id = $2`,
      [prefs.predictiveOptIn, phone],
    );
  }
  const refreshed = await getDonorByPhone(phone);
  if (refreshed) return refreshed;
  return rows[0] ? mapDonor(rows[0]) : null;
}

export async function updateDonorAlertPreferencesById(
  id: string,
  prefs: UpdateDonorAlertPreferencesInput,
): Promise<Donor | null> {
  if (!(await ready())) return memUpdateDonorAlertPreferencesById(id, prefs);
  const hasAvailable = prefs.isAvailable !== undefined;
  const hasEmail = prefs.email !== undefined;
  const hasEmailOptIn = prefs.emailOptIn !== undefined;
  const hasWhatsappOptIn = prefs.whatsappOptIn !== undefined;
  const hasAlertPlatform = prefs.alertPlatform !== undefined;
  const hasAlertDistricts = prefs.alertDistricts !== undefined;
  const hasAlertBloodGroups = prefs.alertBloodGroups !== undefined;
  const hasPublicListed = prefs.publicListed !== undefined;
  const hasSchedule = prefs.availabilitySchedule !== undefined;
  const normalizedEmail = prefs.email ? prefs.email.trim().toLowerCase() : null;

  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET is_available = CASE WHEN $2 THEN $3::boolean ELSE is_available END,
            email = CASE WHEN $4 THEN $5::varchar ELSE email END,
            email_opt_in = CASE WHEN $6 THEN $7::boolean ELSE email_opt_in END,
            whatsapp_opt_in = CASE WHEN $8 THEN $9::boolean ELSE whatsapp_opt_in END,
            alert_platform = CASE WHEN $10 THEN $11::varchar ELSE alert_platform END,
            alert_districts = CASE WHEN $12 THEN $13::text[] ELSE alert_districts END,
            alert_blood_groups = CASE WHEN $14 THEN $15::text[] ELSE alert_blood_groups END,
            public_listed = CASE WHEN $16 THEN $17::boolean ELSE public_listed END,
            availability_schedule = CASE WHEN $18 THEN $19::jsonb ELSE availability_schedule END,
            availability_updated_at = CASE WHEN $18 THEN now() ELSE availability_updated_at END,
            last_confirmed_at = now()
      WHERE id = $1::uuid
      RETURNING *`,
    [
      id,
      hasAvailable,
      Boolean(prefs.isAvailable),
      hasEmail,
      normalizedEmail,
      hasEmailOptIn,
      Boolean(prefs.emailOptIn),
      hasWhatsappOptIn,
      Boolean(prefs.whatsappOptIn),
      hasAlertPlatform,
      prefs.alertPlatform ?? null,
      hasAlertDistricts,
      prefs.alertDistricts ?? [],
      hasAlertBloodGroups,
      prefs.alertBloodGroups ?? [],
      hasPublicListed,
      Boolean(prefs.publicListed),
      hasSchedule,
      JSON.stringify(prefs.availabilitySchedule ?? []),
    ],
  );
  if (prefs.smsOptIn !== undefined) {
    await getPool().query(
      `UPDATE donors SET sms_opt_in = $1 WHERE id = $2::uuid`,
      [prefs.smsOptIn, id],
    );
  }
  if (prefs.voiceOptIn !== undefined) {
    await getPool().query(
      `UPDATE donors SET voice_opt_in = $1 WHERE id = $2::uuid`,
      [prefs.voiceOptIn, id],
    );
  }
  if (prefs.alertsPaused !== undefined) {
    await getPool().query(
      `UPDATE donors SET alerts_paused = $1 WHERE id = $2::uuid`,
      [prefs.alertsPaused, id],
    );
  }
  if (prefs.dailyAlertCap !== undefined) {
    await getPool().query(
      `UPDATE donors SET daily_alert_cap = $1 WHERE id = $2::uuid`,
      [prefs.dailyAlertCap, id],
    );
  }
  if (prefs.quietHoursStart !== undefined) {
    await getPool().query(
      `UPDATE donors SET quiet_hours_start = $1 WHERE id = $2::uuid`,
      [prefs.quietHoursStart, id],
    );
  }
  if (prefs.quietHoursEnd !== undefined) {
    await getPool().query(
      `UPDATE donors SET quiet_hours_end = $1 WHERE id = $2::uuid`,
      [prefs.quietHoursEnd, id],
    );
  }
  if (prefs.predictiveOptIn !== undefined) {
    await getPool().query(
      `UPDATE donors SET predictive_opt_in = $1 WHERE id = $2::uuid`,
      [prefs.predictiveOptIn, id],
    );
  }
  const refreshed = await getDonorById(id);
  if (refreshed) return refreshed;
  return rows[0] ? mapDonor(rows[0]) : null;
}

export async function suppressDonorEmail(
  email: string,
  reason: string,
): Promise<number> {
  if (!(await ready())) return memSuppressDonorEmail(email, reason);
  const normalized = email.trim().toLowerCase();
  await getPool().query(
    `INSERT INTO email_suppressions (email, reason)
     VALUES ($1, $2)
     ON CONFLICT (email) DO NOTHING`,
    [normalized, reason],
  );
  const { rowCount } = await getPool().query(
    `UPDATE donors SET email_opt_in = false
      WHERE lower(email) = $1 AND email_opt_in = true`,
    [normalized],
  );
  return rowCount ?? 0;
}

export async function optOutDonorEmail(
  phone: string,
  email: string,
): Promise<Donor | null> {
  if (!(await ready())) return memOptOutDonorEmail(phone, email);
  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET email_opt_in = false
      WHERE (phone = $1 OR wa_id = $1)
        AND lower(email) = lower($2)
      RETURNING *`,
    [phone, email.trim().toLowerCase()],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

/**
 * Record that a donor has just donated: move them onto the 90-day cooldown
 * without deleting their registration, so they re-enter matching automatically
 * once eligible again.
 */
export async function confirmDonorEligibility(
  phone: string,
  screening?: { age?: number | null; weightKg?: number | null; healthOk?: boolean | null },
): Promise<Donor | null> {
  if (!(await ready())) return memConfirmDonorEligibility(phone, screening);
  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET age = COALESCE($2, age),
            weight_kg = COALESCE($3, weight_kg),
            health_ok = COALESCE($4, health_ok),
            eligibility_confirmed_at = now(),
            last_confirmed_at = now()
      WHERE phone = $1 OR wa_id = $1
      RETURNING *`,
    [phone, screening?.age ?? null, screening?.weightKg ?? null, screening?.healthOk ?? null],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

export async function markDonorDonated(
  phone: string,
): Promise<Donor | null> {
  if (!(await ready())) return memMarkDonorDonated(phone);
  const existing = await getDonorByPhone(phone);
  if (existing?.lastDonatedAt) {
    const days =
      (Date.now() - new Date(existing.lastDonatedAt).getTime()) / 86_400_000;
    if (days < 90) {
      await getPool().query(
        `UPDATE donors SET cooldown_violation_count = cooldown_violation_count + 1
          WHERE phone = $1 OR wa_id = $1`,
        [phone],
      );
    }
  }
  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET last_donated_at = now(),
            last_confirmed_at = now(),
            donation_count = donation_count + 1,
            fulfillment_count = fulfillment_count + 1
      WHERE phone = $1 OR wa_id = $1
      RETURNING *`,
    [phone],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}


export async function setDonorAvailabilityById(
  id: string,
  isAvailable: boolean,
): Promise<Donor | null> {
  if (!(await ready())) return memSetDonorAvailabilityById(id, isAvailable);
  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET is_available = $2,
            last_confirmed_at = CASE WHEN $2 THEN now() ELSE last_confirmed_at END
      WHERE id = $1::uuid
      RETURNING *`,
    [id, isAvailable],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

export async function markDonorDonatedById(id: string): Promise<Donor | null> {
  if (!(await ready())) return memMarkDonorDonatedById(id);
  const existing = await getDonorById(id);
  if (existing?.lastDonatedAt) {
    const days =
      (Date.now() - new Date(existing.lastDonatedAt).getTime()) / 86_400_000;
    if (days < 90) {
      await getPool().query(
        `UPDATE donors SET cooldown_violation_count = cooldown_violation_count + 1
          WHERE id = $1::uuid`,
        [id],
      );
    }
  }
  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET last_donated_at = now(),
            last_confirmed_at = now(),
            donation_count = donation_count + 1,
            fulfillment_count = fulfillment_count + 1
      WHERE id = $1::uuid
      RETURNING *`,
    [id],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

export async function setDonorVisibilityById(
  id: string,
  publicListed: boolean,
): Promise<Donor | null> {
  if (!(await ready())) return memSetDonorVisibilityById(id, publicListed);
  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET public_listed = $2,
            visibility_prompted_at = now()
      WHERE id = $1::uuid
      RETURNING *`,
    [id, publicListed],
  );
  return rows[0] ? mapDonor(rows[0]) : null;
}

export async function recordDonorOffer(phone: string): Promise<void> {
  if (!(await ready())) {
    memRecordDonorOffer(phone);
    return;
  }
  await getPool().query(
    `UPDATE donors SET offer_count = offer_count + 1 WHERE phone = $1 OR wa_id = $1`,
    [phone],
  );
}

export async function recordDonorFulfillment(phone: string): Promise<void> {
  if (!(await ready())) {
    memRecordDonorFulfillment(phone);
    return;
  }
  await getPool().query(
    `UPDATE donors SET fulfillment_count = fulfillment_count + 1 WHERE phone = $1 OR wa_id = $1`,
    [phone],
  );
}

export async function recordDonorNoShow(phone: string): Promise<void> {
  if (!(await ready())) {
    memRecordDonorNoShow(phone);
    return;
  }
  await getPool().query(
    `UPDATE donors SET no_show_count = no_show_count + 1, last_no_show_at = now() WHERE phone = $1 OR wa_id = $1`,
    [phone],
  );
}

export async function recordDonorCooldownViolation(phone: string): Promise<void> {
  if (!(await ready())) {
    memRecordDonorCooldownViolation(phone);
    return;
  }
  await getPool().query(
    `UPDATE donors SET cooldown_violation_count = cooldown_violation_count + 1 WHERE phone = $1 OR wa_id = $1`,
    [phone],
  );
}

export async function recordNoShowsForRequest(requestId: string): Promise<void> {
  if (!(await ready())) return;
  const { rows } = await getPool().query<{ phone: string }>(
    `SELECT DISTINCT phone FROM donor_alerts
      WHERE request_id = $1::uuid AND donor_response = 'OFFERED'`,
    [requestId],
  );
  for (const row of rows) {
    await recordDonorNoShow(row.phone);
  }
}

export type NoShowDispute = {
  id: string;
  donorId: string | null;
  phone: string;
  reason: string | null;
  status: string;
  createdAt: string;
  resolvedAt: string | null;
};

export async function createNoShowDispute(
  phone: string,
  reason: string | null = null,
): Promise<NoShowDispute> {
  const normalized = normalizePhone(phone) ?? phone.trim();
  const donor = await getDonorByPhone(normalized).catch(() => null);
  if (!(await ready())) {
    const r = memCreateNoShowDispute(normalized, donor?.id ?? null, reason);
    return {
      id: r.id,
      donorId: donor?.id ?? null,
      phone: normalized,
      reason,
      status: "PENDING",
      createdAt: r.createdAt,
      resolvedAt: null,
    };
  }
  const id = makeId();
  await getPool().query(
    `INSERT INTO no_show_disputes (id, donor_id, phone, reason) VALUES ($1::uuid, $2::uuid, $3, $4)`,
    [id, donor?.id ?? null, normalized, reason],
  );
  const { rows } = await getPool().query<{
    id: string;
    donor_id: string | null;
    phone: string;
    reason: string | null;
    status: string;
    created_at: Date;
    resolved_at: Date | null;
  }>(`SELECT * FROM no_show_disputes WHERE id = $1::uuid`, [id]);
  const row = rows[0];
  return {
    id: row.id,
    donorId: row.donor_id,
    phone: row.phone,
    reason: row.reason,
    status: row.status,
    createdAt: row.created_at.toISOString(),
    resolvedAt: row.resolved_at ? row.resolved_at.toISOString() : null,
  };
}

export async function listNoShowDisputes(
  status?: string,
): Promise<NoShowDispute[]> {
  if (!(await ready())) {
    return memListNoShowDisputes(status).map((d) => ({
      id: d.id,
      donorId: d.donorId,
      phone: d.phone,
      reason: d.reason,
      status: d.status,
      createdAt: d.createdAt,
      resolvedAt: d.resolvedAt,
    }));
  }
  const params: unknown[] = [];
  let where = "";
  if (status) {
    params.push(status);
    where = "WHERE status = $1";
  }
  const { rows } = await getPool().query<{
    id: string;
    donor_id: string | null;
    phone: string;
    reason: string | null;
    status: string;
    created_at: Date;
    resolved_at: Date | null;
  }>(`SELECT * FROM no_show_disputes ${where} ORDER BY created_at DESC`, params);
  return rows.map((r) => ({
    id: r.id,
    donorId: r.donor_id,
    phone: r.phone,
    reason: r.reason,
    status: r.status,
    createdAt: r.created_at.toISOString(),
    resolvedAt: r.resolved_at ? r.resolved_at.toISOString() : null,
  }));
}

export async function resolveNoShowDispute(
  id: string,
  decision: "RESOLVED" | "REJECTED",
): Promise<boolean> {
  if (!(await ready())) return memResolveNoShowDispute(id, decision);
  const { rows } = await getPool().query<{ phone: string; status: string }>(
    `SELECT phone, status FROM no_show_disputes WHERE id = $1::uuid`,
    [id],
  );
  const dispute = rows[0];
  if (!dispute || dispute.status !== "PENDING") return false;
  await getPool().query(
    `UPDATE no_show_disputes SET status = $2, resolved_at = now() WHERE id = $1::uuid`,
    [id, decision],
  );
  if (decision === "RESOLVED") {
    await getPool()
      .query(
        `UPDATE donors SET no_show_count = GREATEST(no_show_count - 1, 0) WHERE phone = $1 OR wa_id = $1`,
        [dispute.phone],
      )
      .catch(() => undefined);
  }
  return true;
}
