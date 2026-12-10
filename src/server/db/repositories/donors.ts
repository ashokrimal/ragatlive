import { COMPATIBLE_DONORS as COMPATIBLE_GROUPS } from "@/shared/blood-logic";
import { DONOR_FRESHNESS } from "@/server/donor-freshness";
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
  memGetDonorById,
  memGetDonorByPhone,
  memGetDonorByDiscordId,
  memGetDonorByTelegramId,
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
  memMarkDonorDonatedById,
  memMarkDonorPhoneVerified,
  memMarkDonorEmailAlert,
  memOptOutDonorEmail,
  memRecordAbuseReport,
  memRecordDonorResponse,
  memRecordWhatsAppDelivery,
  memRegisterDonor,
  memDeactivateStaleDonors,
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
  pushOptIn?: boolean;
  lastDonatedAt?: string | null;
  locationConsent?: boolean;
  locationLat?: number | null;
  alertPlatform?: Donor["alertPlatform"];
  locationLng?: number | null;
  publicListed?: boolean;
  phoneVerified?: boolean;
  emailVerified?: boolean;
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
  const hasPushOptIn = input.pushOptIn !== undefined;
  const normalizedEmail = input.email ? input.email.trim().toLowerCase() : null;
  const emailOptIn = Boolean(input.emailOptIn && normalizedEmail);
  const whatsappOptIn = input.whatsappOptIn ?? true;
  const smsOptIn = input.smsOptIn ?? false;
  const pushOptIn = input.pushOptIn ?? false;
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
       email_verified_at, discord_user_id, telegram_user_id
     ) VALUES ($1, COALESCE(NULLIF($2::text, ''), 'Volunteer donor'), $3, $4, $5, $6, $7, $8, $9, $10, true, $11, $12, $13, $14, $15, $16, CASE WHEN $23 THEN now() ELSE NULL END, CASE WHEN $24 THEN now() ELSE NULL END, $25, $26)
     ON CONFLICT (phone) DO UPDATE SET
       name = CASE WHEN $2::text <> '' THEN EXCLUDED.name ELSE donors.name END,
       blood_group = EXCLUDED.blood_group,
       city = EXCLUDED.city,
       district = EXCLUDED.district,
       wa_id = COALESCE(EXCLUDED.wa_id, donors.wa_id),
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
    ],
  );
  if (input.alertPlatform !== undefined) {
    await getPool().query(
      `UPDATE donors SET alert_platform = $1 WHERE id = $2::uuid`,
      [input.alertPlatform, rows[0].id],
    );
  }
  if (input.smsOptIn !== undefined || input.pushOptIn !== undefined) {
    await getPool().query(
      `UPDATE donors
          SET sms_opt_in = CASE WHEN $1::boolean IS NOT NULL THEN $1::boolean ELSE sms_opt_in END,
              push_opt_in = CASE WHEN $2::boolean IS NOT NULL THEN $2::boolean ELSE push_opt_in END
        WHERE id = $3::uuid`,
      [input.smsOptIn ?? null, input.pushOptIn ?? null, rows[0].id],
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
  if (!(await ready())) return memGetDonorByPhone(phone);
  const { rows } = await getPool().query<DonorRow>(
    `SELECT * FROM donors WHERE phone = $1 OR wa_id = $1 LIMIT 1`,
    [phone],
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

export interface UpdateDonorAlertPreferencesInput {
  isAvailable?: boolean;
  email?: string | null;
  emailOptIn?: boolean;
  whatsappOptIn?: boolean;
  smsOptIn?: boolean;
  pushOptIn?: boolean;
  alertPlatform?: Donor["alertPlatform"];
  alertDistricts?: string[];
  alertBloodGroups?: string[];
  publicListed?: boolean;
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
    ],
  );
  if (prefs.smsOptIn !== undefined || prefs.pushOptIn !== undefined) {
    await getPool().query(
      `UPDATE donors
          SET sms_opt_in = CASE WHEN $1::boolean IS NOT NULL THEN $1::boolean ELSE sms_opt_in END,
              push_opt_in = CASE WHEN $2::boolean IS NOT NULL THEN $2::boolean ELSE push_opt_in END
        WHERE phone = $3 OR wa_id = $3`,
      [prefs.smsOptIn ?? null, prefs.pushOptIn ?? null, phone],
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
    ],
  );
  if (prefs.smsOptIn !== undefined || prefs.pushOptIn !== undefined) {
    await getPool().query(
      `UPDATE donors
          SET sms_opt_in = CASE WHEN $1::boolean IS NOT NULL THEN $1::boolean ELSE sms_opt_in END,
              push_opt_in = CASE WHEN $2::boolean IS NOT NULL THEN $2::boolean ELSE push_opt_in END
        WHERE id = $3::uuid`,
      [prefs.smsOptIn ?? null, prefs.pushOptIn ?? null, id],
    );
  }
  const refreshed = await getDonorById(id);
  if (refreshed) return refreshed;
  return rows[0] ? mapDonor(rows[0]) : null;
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
export async function markDonorDonated(
  phone: string,
): Promise<Donor | null> {
  if (!(await ready())) return memMarkDonorDonated(phone);
  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET last_donated_at = now(),
            last_confirmed_at = now(),
            donation_count = donation_count + 1,
            is_available = false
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
  const { rows } = await getPool().query<DonorRow>(
    `UPDATE donors
        SET last_donated_at = now(),
            last_confirmed_at = now(),
            donation_count = donation_count + 1,
            is_available = false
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
