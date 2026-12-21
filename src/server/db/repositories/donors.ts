import { Prisma, type Donor as PrismaDonor } from "@/generated/prisma/client";
import {
  DONOR_FRESHNESS,
  DONOR_REENGAGEMENT,
} from "@/server/donor-freshness";
import type { AvailabilitySchedule } from "@/shared/availability";
import type { BloodGroup, Donor } from "@/shared/types";
import { getActiveCountryPack } from "@/data/countries";
import { makeDonorCode, makeId, normalizePhone } from "@/shared/utils";
import { ready, mapDonor, type DonorRow } from "../client";
import { getPrisma } from "../prisma";
import {
  memConfirmDonorEligibility,
  memCreateNoShowDispute,
  memDeactivateStaleDonors,
  memGetDonorByCode,
  memGetDonorById,
  memGetDonorByPhone,
  memGetDonorByDiscordId,
  memGetDonorByTelegramId,
  memListDonors,
  memListNoShowDisputes,
  memListReengagementCandidates,
  memMarkDonorDonated,
  memMarkDonorDonatedById,
  memMarkDonorPhoneVerified,
  memMarkDonorReengagementSent,
  memOptOutDonorEmail,
  memRecordDonorCooldownViolation,
  memRecordDonorFulfillment,
  memRecordDonorNoShow,
  memRecordDonorOffer,
  memResolveNoShowDispute,
  memSetDonorAvailability,
  memSetDonorAvailabilityById,
  memSetDonorDiscordId,
  memSetDonorTelegramId,
  memSetDonorTelegramIdByCode,
  memSetDonorVisibility,
  memSetDonorVisibilityById,
  memSuppressDonorEmail,
  memRegisterDonor,
  memUpdateDonorAlertPreferences,
  memUpdateDonorAlertPreferencesById,
} from "../memory";

const DAY_MS = 86_400_000;

function toDonorRow(row: PrismaDonor): DonorRow {
  return {
    id: row.id,
    donor_code: row.donorCode,
    name: row.name,
    blood_group: row.bloodGroup as BloodGroup,
    phone: row.phone,
    wa_id: row.waId,
    discord_user_id: row.discordUserId,
    telegram_user_id: row.telegramUserId,
    alert_platform: row.alertPlatform,
    email: row.email,
    email_opt_in: row.emailOptIn,
    whatsapp_opt_in: row.whatsappOptIn,
    sms_opt_in: row.smsOptIn,
    voice_opt_in: row.voiceOptIn,
    predictive_opt_in: row.predictiveOptIn,
    alerts_paused: row.alertsPaused,
    daily_alert_cap: row.dailyAlertCap,
    quiet_hours_start: row.quietHoursStart,
    quiet_hours_end: row.quietHoursEnd,
    alert_districts: row.alertDistricts,
    alert_blood_groups: row.alertBloodGroups,
    city: row.city,
    district: row.district,
    country_code: row.countryCode,
    is_available: row.isAvailable,
    availability_schedule: row.availabilitySchedule,
    availability_updated_at: row.availabilityUpdatedAt,
    last_donated_at: row.lastDonatedAt,
    created_at: row.createdAt,
    location_consent: row.locationConsent,
    location_lat: row.locationLat,
    location_lng: row.locationLng,
    public_listed: row.publicListed,
    donation_count: row.donationCount,
    helpful_count: row.helpfulCount,
    offer_count: row.offerCount,
    fulfillment_count: row.fulfillmentCount,
    no_show_count: row.noShowCount,
    cooldown_violation_count: row.cooldownViolationCount,
    age: row.age,
    weight_kg: row.weightKg,
    health_ok: row.healthOk,
    eligibility_confirmed_at: row.eligibilityConfirmedAt,
    last_no_show_at: row.lastNoShowAt,
    response_time_ms:
      row.responseTimeMs === null ? null : Number(row.responseTimeMs),
    avg_response_time_ms:
      row.avgResponseTimeMs === null ? null : Number(row.avgResponseTimeMs),
    response_count: row.responseCount,
    last_confirmed_at: row.lastConfirmedAt,
    reengagement_sent_at: row.reengagementSentAt,
    visibility_prompted_at: row.visibilityPromptedAt,
    phone_verified_at: row.phoneVerifiedAt,
    email_verified_at: row.emailVerifiedAt,
  };
}

const byPhoneOrWaId = (phone: string) => ({
  OR: [{ phone }, { waId: phone }],
});

export async function listDonors(): Promise<Donor[]> {
  if (!(await ready())) return memListDonors();
  const rows = await getPrisma().donor.findMany({
    orderBy: { createdAt: "desc" },
  });
  return rows.map((row) => mapDonor(toDonorRow(row)));
}

/** Delete one donor row only when both the id and phone match the device claim. */
export async function deleteDonorByIdAndPhone(
  id: string,
  phone: string,
): Promise<boolean> {
  if (!(await ready())) return false;
  const result = await getPrisma().donor.deleteMany({
    where: { id, phone },
  });
  return result.count > 0;
}

/** Save the donor's opt-in location consent and coarse coordinates. */
export async function updateDonorLocationConsent(
  phone: string,
  consent: boolean,
  locationLat: number | null,
  locationLng: number | null,
): Promise<number> {
  if (!(await ready())) return 0;
  const result = await getPrisma().donor.updateMany({
    where: byPhoneOrWaId(phone),
    data: { locationConsent: consent, locationLat, locationLng },
  });
  return result.count;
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
  const hasLocation = input.locationConsent !== undefined;
  const hasPublicListed = input.publicListed !== undefined;
  const normalizedEmail = input.email ? input.email.trim().toLowerCase() : null;
  const emailOptIn = Boolean(input.emailOptIn && normalizedEmail);
  const whatsappOptIn = input.whatsappOptIn ?? true;
  const smsOptIn = input.smsOptIn ?? false;
  const now = new Date();
  const consent = Boolean(input.locationConsent);
  const lat =
    consent && typeof input.locationLat === "number" ? input.locationLat : null;
  const lng =
    consent && typeof input.locationLng === "number" ? input.locationLng : null;
  const phoneVerified = input.phoneVerified === true;
  const emailVerified = input.emailVerified === true;
  const verified = phoneVerified || emailVerified;
  const insertPublicListed = input.publicListed === true && verified;
  const waId = input.waId ?? input.phone;
  const countryCode = input.countryCode ?? getActiveCountryPack().code;
  const donorCode = makeDonorCode();
  const optional: Prisma.DonorUpdateInput = {};
  if (input.alertPlatform !== undefined) optional.alertPlatform = input.alertPlatform;
  if (input.smsOptIn !== undefined) optional.smsOptIn = input.smsOptIn;
  if (input.voiceOptIn !== undefined) optional.voiceOptIn = input.voiceOptIn;
  if (input.alertsPaused !== undefined) optional.alertsPaused = input.alertsPaused;
  if (input.dailyAlertCap !== undefined) optional.dailyAlertCap = input.dailyAlertCap;
  if (input.quietHoursStart !== undefined) optional.quietHoursStart = input.quietHoursStart;
  if (input.quietHoursEnd !== undefined) optional.quietHoursEnd = input.quietHoursEnd;
  if (input.predictiveOptIn !== undefined) optional.predictiveOptIn = input.predictiveOptIn;
  const prisma = getPrisma();
  const row = await prisma.$transaction(async (tx) => {
    const existing = await tx.donor.findUnique({ where: { phone: input.phone } });
    const update: Prisma.DonorUpdateInput = {
      ...optional,
      bloodGroup: input.bloodGroup,
      city: input.city,
      district: input.district,
      waId:
        existing?.waId === null ||
        existing?.waId === undefined ||
        existing.waId.startsWith("web:")
          ? waId
          : existing.waId,
      donorCode: existing?.donorCode ?? donorCode,
      countryCode,
      discordUserId: input.discordUserId ?? existing?.discordUserId ?? null,
      telegramUserId: input.telegramUserId ?? existing?.telegramUserId ?? null,
      isAvailable: true,
      lastConfirmedAt: now,
    };
    if (name !== "") update.name = name;
    if (hasEmail) update.email = normalizedEmail;
    if (hasEmailOptIn) update.emailOptIn = emailOptIn;
    if (hasWhatsappOptIn) update.whatsappOptIn = whatsappOptIn;
    if (hasLastDonated) {
      update.lastDonatedAt = input.lastDonatedAt
        ? new Date(input.lastDonatedAt)
        : null;
    }
    if (hasLocation) {
      update.locationConsent = consent;
      update.locationLat = lat;
      update.locationLng = lng;
    }
    if (hasPublicListed) {
      const canList =
        phoneVerified ||
        emailVerified ||
        Boolean(existing?.phoneVerifiedAt) ||
        Boolean(existing?.emailVerifiedAt);
      update.publicListed = canList ? insertPublicListed : false;
    }
    if (phoneVerified) update.phoneVerifiedAt = now;
    if (emailVerified) update.emailVerifiedAt = now;
    const create: Prisma.DonorCreateInput = {
      id: makeId(),
      name: name || "Volunteer donor",
      bloodGroup: input.bloodGroup,
      phone: input.phone,
      waId,
      city: input.city,
      district: input.district,
      email: normalizedEmail,
      emailOptIn,
      whatsappOptIn,
      smsOptIn,
      voiceOptIn: input.voiceOptIn ?? false,
      predictiveOptIn: input.predictiveOptIn ?? false,
      alertsPaused: input.alertsPaused ?? false,
      dailyAlertCap: input.dailyAlertCap ?? null,
      quietHoursStart: input.quietHoursStart ?? null,
      quietHoursEnd: input.quietHoursEnd ?? null,
      alertPlatform: input.alertPlatform ?? null,
      lastDonatedAt: input.lastDonatedAt ? new Date(input.lastDonatedAt) : null,
      createdAt: now,
      lastConfirmedAt: now,
      isAvailable: true,
      locationConsent: consent,
      locationLat: lat,
      locationLng: lng,
      publicListed: insertPublicListed,
      phoneVerifiedAt: phoneVerified ? now : null,
      emailVerifiedAt: emailVerified ? now : null,
      discordUserId: input.discordUserId ?? null,
      telegramUserId: input.telegramUserId ?? null,
      donorCode,
      countryCode,
      alertDistricts: [],
      alertBloodGroups: [],
    };
    return tx.donor.upsert({
      where: { phone: input.phone },
      create,
      update,
    });
  });
  return mapDonor(toDonorRow(row));
}

/**
 * Keep the donor's verified state in step with the phone OTP. Called when a
 * donor claims a device or registers after a code, so the badge and the public
 * directory rule do not need a second lookup.
 */
export async function markDonorPhoneVerified(phone: string): Promise<void> {
  if (!(await ready())) return memMarkDonorPhoneVerified(phone);
  await getPrisma().donor.updateMany({
    where: { ...byPhoneOrWaId(phone), phoneVerifiedAt: null },
    data: { phoneVerifiedAt: new Date() },
  });
}

export async function getDonorByPhone(phone: string): Promise<Donor | null> {
  const normalized = normalizePhone(phone) ?? phone.trim();
  if (!(await ready())) return memGetDonorByPhone(normalized);
  const row = await getPrisma().donor.findFirst({
    where: byPhoneOrWaId(normalized),
  });
  return row ? mapDonor(toDonorRow(row)) : null;
}

export async function getDonorByCode(code: string): Promise<Donor | null> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;
  if (!(await ready())) return memGetDonorByCode(normalized);
  const row = await getPrisma().donor.findFirst({
    where: { donorCode: { equals: normalized, mode: "insensitive" } },
  });
  return row ? mapDonor(toDonorRow(row)) : null;
}

export async function setDonorDiscordId(
  code: string,
  discordUserId: string,
): Promise<Donor | null> {
  const normalized = code.trim().toUpperCase();
  if (!(await ready())) return memSetDonorDiscordId(normalized, discordUserId);
  const prisma = getPrisma();
  const existing = await prisma.donor.findFirst({
    where: { donorCode: { equals: normalized, mode: "insensitive" } },
    select: { id: true },
  });
  if (!existing) return null;
  const row = await prisma.donor.update({
    where: { id: existing.id },
    data: { discordUserId, lastConfirmedAt: new Date() },
  });
  return mapDonor(toDonorRow(row));
}

export async function setDonorTelegramIdByCode(
  code: string,
  telegramUserId: string,
): Promise<Donor | null> {
  const normalized = code.trim().toUpperCase();
  if (!(await ready())) return memSetDonorTelegramIdByCode(normalized, telegramUserId);
  const prisma = getPrisma();
  const existing = await prisma.donor.findFirst({
    where: { donorCode: { equals: normalized, mode: "insensitive" } },
    select: { id: true },
  });
  if (!existing) return null;
  const row = await prisma.donor.update({
    where: { id: existing.id },
    data: { telegramUserId, lastConfirmedAt: new Date() },
  });
  return mapDonor(toDonorRow(row));
}

export async function getDonorByDiscordId(userId: string): Promise<Donor | null> {
  if (!(await ready())) return memGetDonorByDiscordId(userId);
  const row = await getPrisma().donor.findFirst({
    where: { discordUserId: userId },
  });
  return row ? mapDonor(toDonorRow(row)) : null;
}

export async function getDonorByTelegramId(userId: string): Promise<Donor | null> {
  if (!(await ready())) return memGetDonorByTelegramId(userId);
  const row = await getPrisma().donor.findFirst({
    where: { telegramUserId: userId },
  });
  return row ? mapDonor(toDonorRow(row)) : null;
}

export async function setDonorAvailability(
  phone: string,
  isAvailable: boolean,
): Promise<Donor | null> {
  if (!(await ready())) return memSetDonorAvailability(phone, isAvailable);
  const prisma = getPrisma();
  const existing = await prisma.donor.findFirst({
    where: byPhoneOrWaId(phone),
    select: { id: true },
  });
  if (!existing) return null;
  const row = await prisma.donor.update({
    where: { id: existing.id },
    data: {
      isAvailable,
      ...(isAvailable ? { lastConfirmedAt: new Date() } : {}),
    },
  });
  return mapDonor(toDonorRow(row));
}

export async function setDonorTelegramId(
  phone: string,
  telegramUserId: string,
): Promise<Donor | null> {
  if (!(await ready())) return memSetDonorTelegramId(phone, telegramUserId);
  const prisma = getPrisma();
  const existing = await prisma.donor.findFirst({
    where: byPhoneOrWaId(phone),
    select: { id: true },
  });
  if (!existing) return null;
  const row = await prisma.donor.update({
    where: { id: existing.id },
    data: { telegramUserId, lastConfirmedAt: new Date() },
  });
  return mapDonor(toDonorRow(row));
}

export async function getDonorById(id: string): Promise<Donor | null> {
  if (!(await ready())) return memGetDonorById(id);
  const row = await getPrisma().donor.findUnique({ where: { id } });
  return row ? mapDonor(toDonorRow(row)) : null;
}

export async function setDonorVisibility(
  phone: string,
  publicListed: boolean,
): Promise<Donor | null> {
  if (!(await ready())) return memSetDonorVisibility(phone, publicListed);
  const prisma = getPrisma();
  const existing = await prisma.donor.findFirst({
    where: byPhoneOrWaId(phone),
    select: { id: true },
  });
  if (!existing) return null;
  const row = await prisma.donor.update({
    where: { id: existing.id },
    data: { publicListed, visibilityPromptedAt: new Date() },
  });
  return mapDonor(toDonorRow(row));
}

/** Switch off donors who have not confirmed availability for a year. */
export async function deactivateStaleDonors(
  now: Date = new Date(),
): Promise<number> {
  if (!(await ready())) return memDeactivateStaleDonors(now);
  const cutoff = new Date(
    now.getTime() - DONOR_FRESHNESS.deactivateAfterDays * DAY_MS,
  );
  const result = await getPrisma().donor.updateMany({
    where: { isAvailable: true, lastConfirmedAt: { lt: cutoff } },
    data: { isAvailable: false },
  });
  return result.count;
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
  const nowDate = new Date(now);
  const afterCutoff = new Date(
    nowDate.getTime() - DONOR_REENGAGEMENT.afterDays * DAY_MS,
  );
  const staleCutoff = new Date(
    nowDate.getTime() - DONOR_FRESHNESS.alertAfterDays * DAY_MS,
  );
  const cooldownCutoff = new Date(
    nowDate.getTime() - DONOR_REENGAGEMENT.cooldownDays * DAY_MS,
  );
  const repeatCutoff = new Date(
    nowDate.getTime() - DONOR_REENGAGEMENT.repeatAfterDays * DAY_MS,
  );
  const rows = await getPrisma().donor.findMany({
    where: {
      isAvailable: true,
      alertsPaused: false,
      lastConfirmedAt: { lte: afterCutoff, gt: staleCutoff },
      AND: [
        {
          OR: [
            { lastDonatedAt: null },
            { lastDonatedAt: { lte: cooldownCutoff } },
          ],
        },
        {
          OR: [
            { reengagementSentAt: null },
            { reengagementSentAt: { lte: repeatCutoff } },
          ],
        },
      ],
      OR: [
        { whatsappOptIn: true },
        { telegramUserId: { not: null } },
        { discordUserId: { not: null } },
        { waId: { startsWith: "tg:" } },
      ],
    },
    select: {
      phone: true,
      waId: true,
      telegramUserId: true,
      discordUserId: true,
      whatsappOptIn: true,
      quietHoursStart: true,
      quietHoursEnd: true,
    },
    orderBy: { lastConfirmedAt: "asc" },
  });
  const hour = nowDate.getUTCHours();
  const candidates: ReengagementCandidate[] = [];
  for (const row of rows) {
    if (row.quietHoursStart !== null && row.quietHoursEnd !== null) {
      const start = row.quietHoursStart;
      const end = row.quietHoursEnd;
      if (
        start < end
          ? hour >= start && hour < end
          : start > end
            ? hour >= start || hour < end
            : false
      ) {
        continue;
      }
    }
    const channels: ReengagementChannel[] = [];
    if (
      row.whatsappOptIn &&
      row.waId &&
      !row.waId.startsWith("tg:") &&
      !row.waId.startsWith("web:")
    ) {
      channels.push("WHATSAPP");
    }
    if (row.waId?.startsWith("tg:") || row.telegramUserId) {
      channels.push("TELEGRAM");
    }
    if (row.discordUserId) {
      channels.push("DISCORD");
    }
    if (channels.length === 0) continue;
    candidates.push({
      phone: row.phone,
      waId: row.waId,
      telegramUserId: row.telegramUserId,
      discordUserId: row.discordUserId,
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
  const prisma = getPrisma();
  const existing = await prisma.donor.findFirst({
    where: byPhoneOrWaId(phone),
    select: { id: true },
  });
  if (!existing) return null;
  const row = await prisma.donor.update({
    where: { id: existing.id },
    data: { reengagementSentAt: new Date(now) },
  });
  return mapDonor(toDonorRow(row));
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

function preferenceUpdate(
  prefs: UpdateDonorAlertPreferencesInput,
): Prisma.DonorUpdateInput {
  const data: Prisma.DonorUpdateInput = { lastConfirmedAt: new Date() };
  if (prefs.isAvailable !== undefined) data.isAvailable = prefs.isAvailable;
  if (prefs.email !== undefined) {
    data.email = prefs.email ? prefs.email.trim().toLowerCase() : null;
  }
  if (prefs.emailOptIn !== undefined) data.emailOptIn = Boolean(prefs.emailOptIn);
  if (prefs.whatsappOptIn !== undefined) {
    data.whatsappOptIn = Boolean(prefs.whatsappOptIn);
  }
  if (prefs.alertPlatform !== undefined) data.alertPlatform = prefs.alertPlatform;
  if (prefs.alertDistricts !== undefined) {
    data.alertDistricts = prefs.alertDistricts ?? [];
  }
  if (prefs.alertBloodGroups !== undefined) {
    data.alertBloodGroups = prefs.alertBloodGroups ?? [];
  }
  if (prefs.publicListed !== undefined) {
    data.publicListed = Boolean(prefs.publicListed);
  }
  if (prefs.availabilitySchedule !== undefined) {
    data.availabilitySchedule = (prefs.availabilitySchedule ??
      []) as unknown as Prisma.InputJsonValue;
    data.availabilityUpdatedAt = new Date();
  }
  if (prefs.smsOptIn !== undefined) data.smsOptIn = prefs.smsOptIn;
  if (prefs.voiceOptIn !== undefined) data.voiceOptIn = prefs.voiceOptIn;
  if (prefs.alertsPaused !== undefined) data.alertsPaused = prefs.alertsPaused;
  if (prefs.dailyAlertCap !== undefined) data.dailyAlertCap = prefs.dailyAlertCap;
  if (prefs.quietHoursStart !== undefined) {
    data.quietHoursStart = prefs.quietHoursStart;
  }
  if (prefs.quietHoursEnd !== undefined) data.quietHoursEnd = prefs.quietHoursEnd;
  if (prefs.predictiveOptIn !== undefined) {
    data.predictiveOptIn = prefs.predictiveOptIn;
  }
  return data;
}

export async function updateDonorAlertPreferences(
  phone: string,
  prefs: UpdateDonorAlertPreferencesInput,
): Promise<Donor | null> {
  if (!(await ready())) return memUpdateDonorAlertPreferences(phone, prefs);
  const prisma = getPrisma();
  const existing = await prisma.donor.findFirst({
    where: byPhoneOrWaId(phone),
    select: { id: true },
  });
  if (!existing) return null;
  const row = await prisma.donor.update({
    where: { id: existing.id },
    data: preferenceUpdate(prefs),
  });
  return mapDonor(toDonorRow(row));
}

export async function updateDonorAlertPreferencesById(
  id: string,
  prefs: UpdateDonorAlertPreferencesInput,
): Promise<Donor | null> {
  if (!(await ready())) return memUpdateDonorAlertPreferencesById(id, prefs);
  const prisma = getPrisma();
  const existing = await prisma.donor.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) return null;
  const row = await prisma.donor.update({
    where: { id: existing.id },
    data: preferenceUpdate(prefs),
  });
  return mapDonor(toDonorRow(row));
}

export async function suppressDonorEmail(
  email: string,
  reason: string,
): Promise<number> {
  if (!(await ready())) return memSuppressDonorEmail(email, reason);
  const normalized = email.trim().toLowerCase();
  const prisma = getPrisma();
  await prisma.emailSuppression.createMany({
    data: [{ email: normalized, reason }],
    skipDuplicates: true,
  });
  const result = await prisma.donor.updateMany({
    where: {
      email: { equals: normalized, mode: "insensitive" },
      emailOptIn: true,
    },
    data: { emailOptIn: false },
  });
  return result.count;
}

export async function optOutDonorEmail(
  phone: string,
  email: string,
): Promise<Donor | null> {
  if (!(await ready())) return memOptOutDonorEmail(phone, email);
  const prisma = getPrisma();
  const existing = await prisma.donor.findFirst({
    where: {
      ...byPhoneOrWaId(phone),
      email: { equals: email.trim().toLowerCase(), mode: "insensitive" },
    },
    select: { id: true },
  });
  if (!existing) return null;
  const row = await prisma.donor.update({
    where: { id: existing.id },
    data: { emailOptIn: false },
  });
  return mapDonor(toDonorRow(row));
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
  const prisma = getPrisma();
  const existing = await prisma.donor.findFirst({
    where: byPhoneOrWaId(phone),
    select: { id: true },
  });
  if (!existing) return null;
  const data: Prisma.DonorUpdateInput = {
    eligibilityConfirmedAt: new Date(),
    lastConfirmedAt: new Date(),
  };
  if (screening?.age !== undefined && screening?.age !== null) data.age = screening.age;
  if (screening?.weightKg !== undefined && screening?.weightKg !== null) {
    data.weightKg = screening.weightKg;
  }
  if (screening?.healthOk !== undefined && screening?.healthOk !== null) {
    data.healthOk = screening.healthOk;
  }
  const row = await prisma.donor.update({ where: { id: existing.id }, data });
  return mapDonor(toDonorRow(row));
}

export async function markDonorDonated(
  phone: string,
): Promise<Donor | null> {
  if (!(await ready())) return memMarkDonorDonated(phone);
  const prisma = getPrisma();
  const existing = await prisma.donor.findFirst({
    where: byPhoneOrWaId(phone),
    select: { id: true, lastDonatedAt: true },
  });
  if (!existing) return null;
  const now = new Date();
  const data: Prisma.DonorUpdateInput = {
    lastDonatedAt: now,
    lastConfirmedAt: now,
    donationCount: { increment: 1 },
    fulfillmentCount: { increment: 1 },
  };
  if (existing.lastDonatedAt) {
    const days =
      (Date.now() - existing.lastDonatedAt.getTime()) / 86_400_000;
    if (days < 90) data.cooldownViolationCount = { increment: 1 };
  }
  const row = await prisma.donor.update({ where: { id: existing.id }, data });
  return mapDonor(toDonorRow(row));
}

export async function setDonorAvailabilityById(
  id: string,
  isAvailable: boolean,
): Promise<Donor | null> {
  if (!(await ready())) return memSetDonorAvailabilityById(id, isAvailable);
  const prisma = getPrisma();
  const existing = await prisma.donor.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) return null;
  const row = await prisma.donor.update({
    where: { id },
    data: {
      isAvailable,
      ...(isAvailable ? { lastConfirmedAt: new Date() } : {}),
    },
  });
  return mapDonor(toDonorRow(row));
}

export async function markDonorDonatedById(id: string): Promise<Donor | null> {
  if (!(await ready())) return memMarkDonorDonatedById(id);
  const prisma = getPrisma();
  const existing = await prisma.donor.findUnique({
    where: { id },
    select: { id: true, lastDonatedAt: true },
  });
  if (!existing) return null;
  const now = new Date();
  const data: Prisma.DonorUpdateInput = {
    lastDonatedAt: now,
    lastConfirmedAt: now,
    donationCount: { increment: 1 },
    fulfillmentCount: { increment: 1 },
  };
  if (existing.lastDonatedAt) {
    const days =
      (Date.now() - existing.lastDonatedAt.getTime()) / 86_400_000;
    if (days < 90) data.cooldownViolationCount = { increment: 1 };
  }
  const row = await prisma.donor.update({ where: { id }, data });
  return mapDonor(toDonorRow(row));
}

export async function setDonorVisibilityById(
  id: string,
  publicListed: boolean,
): Promise<Donor | null> {
  if (!(await ready())) return memSetDonorVisibilityById(id, publicListed);
  const prisma = getPrisma();
  const existing = await prisma.donor.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) return null;
  const row = await prisma.donor.update({
    where: { id },
    data: { publicListed, visibilityPromptedAt: new Date() },
  });
  return mapDonor(toDonorRow(row));
}

export async function recordDonorOffer(phone: string): Promise<void> {
  if (!(await ready())) {
    memRecordDonorOffer(phone);
    return;
  }
  await getPrisma().donor.updateMany({
    where: byPhoneOrWaId(phone),
    data: { offerCount: { increment: 1 } },
  });
}

export async function recordDonorFulfillment(phone: string): Promise<void> {
  if (!(await ready())) {
    memRecordDonorFulfillment(phone);
    return;
  }
  await getPrisma().donor.updateMany({
    where: byPhoneOrWaId(phone),
    data: { fulfillmentCount: { increment: 1 } },
  });
}

export async function recordDonorNoShow(phone: string): Promise<void> {
  if (!(await ready())) {
    memRecordDonorNoShow(phone);
    return;
  }
  await getPrisma().donor.updateMany({
    where: byPhoneOrWaId(phone),
    data: { noShowCount: { increment: 1 }, lastNoShowAt: new Date() },
  });
}

export async function recordDonorCooldownViolation(phone: string): Promise<void> {
  if (!(await ready())) {
    memRecordDonorCooldownViolation(phone);
    return;
  }
  await getPrisma().donor.updateMany({
    where: byPhoneOrWaId(phone),
    data: { cooldownViolationCount: { increment: 1 } },
  });
}

export async function recordNoShowsForRequest(requestId: string): Promise<void> {
  if (!(await ready())) return;
  const rows = await getPrisma().donorAlert.findMany({
    where: { requestId, donorResponse: "OFFERED" },
    distinct: ["phone"],
    select: { phone: true },
  });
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
  const row = await getPrisma().noShowDispute.create({
    data: {
      id: makeId(),
      donorId: donor?.id ?? null,
      phone: normalized,
      reason,
    },
  });
  return {
    id: row.id,
    donorId: row.donorId,
    phone: row.phone,
    reason: row.reason,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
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
  const rows = await getPrisma().noShowDispute.findMany({
    where: status ? { status } : undefined,
    orderBy: { createdAt: "desc" },
  });
  return rows.map((r) => ({
    id: r.id,
    donorId: r.donorId,
    phone: r.phone,
    reason: r.reason,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null,
  }));
}

export async function resolveNoShowDispute(
  id: string,
  decision: "RESOLVED" | "REJECTED",
): Promise<boolean> {
  if (!(await ready())) return memResolveNoShowDispute(id, decision);
  const prisma = getPrisma();
  const dispute = await prisma.noShowDispute.findUnique({
    where: { id },
    select: { phone: true, status: true },
  });
  if (!dispute || dispute.status !== "PENDING") return false;
  await prisma.noShowDispute.update({
    where: { id },
    data: { status: decision, resolvedAt: new Date() },
  });
  if (decision === "RESOLVED") {
    try {
      const donor = await prisma.donor.findFirst({
        where: byPhoneOrWaId(dispute.phone),
        select: { id: true, noShowCount: true },
      });
      if (donor) {
        await prisma.donor.update({
          where: { id: donor.id },
          data: { noShowCount: Math.max(0, donor.noShowCount - 1) },
        });
      }
    } catch {
      // Best effort, as before.
    }
  }
  return true;
}
