import { Prisma } from "@/generated/prisma/client";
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
  DonorAlertChannel,
  DonorWebAlert,
  Urgency,
} from "@/shared/types";
import { makeId, normalizePhone } from "@/shared/utils";
import { isSmsConfigured } from "@/server/sms";
import { isVoiceConfigured } from "@/server/voice";
import { ready, iso } from "../client";
import { getPrisma } from "../prisma";
import {
  memClaimAlertDispatch,
  memClaimDonorAlerts,
  memClaimDonorEmailAlerts,
  memCountDonorResponses,
  memGetAlertDeliverySummary,
  memGetRequestAlertDelivery,
  memGetDonorAlertByMessageId,
  memGetEmailAlertDeliverySummary,
  memGetLatestActiveAlertForDonor,
  memGetLatestPendingConfirmationAlertForDonor,
  memListAlertCandidates,
  memListDonorResponses,
  memListDonorWebAlerts,
  memListEmailAlertCandidates,
  memListFailedDonorAlerts,
  memListDonorAlerts,
  memListRetryableDonorAlerts,
  memMarkDonorAlert,
  memMarkDonorEmailAlert,
  memMarkDonorAlertPendingConfirmation,
  memRecordDonorResponse,
  memRecordDonorCheckIn,
  memRecordWhatsAppDelivery,
} from "../memory";

const DAY_MS = 86_400_000;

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
  const prisma = getPrisma();
  const now = new Date();
  const cooldownCutoff = new Date(now.getTime() - 90 * DAY_MS);
  const eligibilityCutoff = new Date(now.getTime() - 90 * DAY_MS);
  const activeCutoff = new Date(now.getTime() - 180 * DAY_MS);

  const matchDistrict: Prisma.DonorWhereInput = {
    OR: [
      { alertDistricts: { isEmpty: true }, district: request.district },
      { alertDistricts: { has: request.district } },
    ],
  };
  const conditions: Prisma.DonorWhereInput[] = [
    widen ? { NOT: matchDistrict } : matchDistrict,
    { isAvailable: true },
    {
      OR: [
        { whatsappOptIn: true },
        ...(smsConfigured ? [{ smsOptIn: true }] : []),
        ...(voiceConfigured ? [{ voiceOptIn: true }] : []),
      ],
    },
    { bloodGroup: { in: groups } },
    { phone: { not: request.contactPhone } },
    {
      OR: [
        { lastDonatedAt: null },
        { lastDonatedAt: { lte: cooldownCutoff } },
      ],
    },
    { OR: [{ age: null }, { age: { gte: 18, lte: 65 } }] },
    { OR: [{ weightKg: null }, { weightKg: { gte: 50 } }] },
    { OR: [{ healthOk: null }, { healthOk: true }] },
    {
      OR: [
        { eligibilityConfirmedAt: null },
        { eligibilityConfirmedAt: { gt: eligibilityCutoff } },
      ],
    },
    { lastConfirmedAt: { gt: activeCutoff } },
    { alertsPaused: false },
    {
      OR: [
        { alertBloodGroups: { isEmpty: true } },
        { alertBloodGroups: { has: request.bloodGroup } },
      ],
    },
  ];
  if (widen) {
    const existing = await prisma.donorAlert.findMany({
      where: { requestId: request.id },
      distinct: ["phone"],
      select: { phone: true },
    });
    if (existing.length > 0) {
      conditions.push({
        phone: { notIn: existing.map((row) => row.phone) },
      });
    }
  }
  const donors = await prisma.donor.findMany({
    where: { AND: conditions },
    select: {
      phone: true,
      waId: true,
      discordUserId: true,
      telegramUserId: true,
      alertPlatform: true,
      bloodGroup: true,
      district: true,
      lastDonatedAt: true,
      lastNoShowAt: true,
      createdAt: true,
      locationConsent: true,
      offerCount: true,
      fulfillmentCount: true,
      helpfulCount: true,
      noShowCount: true,
      cooldownViolationCount: true,
      responseTimeMs: true,
      avgResponseTimeMs: true,
      locationLat: true,
      locationLng: true,
      whatsappOptIn: true,
      smsOptIn: true,
      voiceOptIn: true,
      availabilitySchedule: true,
      dailyAlertCap: true,
      quietHoursStart: true,
      quietHoursEnd: true,
    },
  });

  // Daily alert cap and quiet hours are per-row checks, so apply them in JS.
  const cappedPhones = donors
    .filter((row) => row.dailyAlertCap !== null)
    .map((row) => row.phone);
  const todayCounts = new Map<string, number>();
  if (cappedPhones.length > 0) {
    const startOfDay = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const grouped = await prisma.donorAlert.groupBy({
      by: ["phone"],
      where: { phone: { in: cappedPhones }, createdAt: { gte: startOfDay } },
      _count: { _all: true },
    });
    for (const group of grouped) {
      todayCounts.set(group.phone, group._count._all);
    }
  }
  const hour = now.getUTCHours();
  const rows = donors
    .filter((row) => {
      if (
        row.dailyAlertCap !== null &&
        (todayCounts.get(row.phone) ?? 0) >= row.dailyAlertCap
      ) {
        return false;
      }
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
          return false;
        }
      }
      return true;
    })
    .map((row) => ({
      phone: row.phone,
      wa_id: row.waId,
      discord_user_id: row.discordUserId,
      telegram_user_id: row.telegramUserId,
      alert_platform: row.alertPlatform,
      blood_group: row.bloodGroup as BloodGroup,
      district: row.district,
      last_donated_at: row.lastDonatedAt,
      last_no_show_at: row.lastNoShowAt,
      created_at: row.createdAt,
      location_consent: row.locationConsent,
      offer_count: row.offerCount,
      fulfillment_count: row.fulfillmentCount,
      helpful_count: row.helpfulCount,
      no_show_count: row.noShowCount,
      cooldown_violation_count: row.cooldownViolationCount,
      response_time_ms:
        row.responseTimeMs === null ? null : Number(row.responseTimeMs),
      avg_response_time_ms:
        row.avgResponseTimeMs === null ? null : Number(row.avgResponseTimeMs),
      location_lat: row.locationLat,
      location_lng: row.locationLng,
      whatsapp_opt_in: row.whatsappOptIn,
      sms_opt_in: row.smsOptIn,
      voice_opt_in: row.voiceOptIn,
      availability_schedule: row.availabilitySchedule as unknown,
    }));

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
  const prisma = getPrisma();
  const donor = await prisma.donor.findFirst({
    where: { phone },
    select: {
      bloodGroup: true,
      isAvailable: true,
      lastConfirmedAt: true,
      lastDonatedAt: true,
      alertDistricts: true,
      alertBloodGroups: true,
      district: true,
    },
  });
  if (!donor) return [];
  const recipientGroups = compatibleRecipientGroups(
    donor.bloodGroup as BloodGroup,
  );
  if (recipientGroups.length === 0) return [];
  const now = new Date();
  const activeCutoff = new Date(now.getTime() - 180 * DAY_MS);
  const cooldownCutoff = new Date(now.getTime() - 90 * DAY_MS);
  if (!donor.isAvailable || donor.lastConfirmedAt <= activeCutoff) return [];
  if (donor.lastDonatedAt && donor.lastDonatedAt > cooldownCutoff) return [];

  const rows = await prisma.bloodRequest.findMany({
    where: {
      status: "ACTIVE",
      expiresAt: { gt: now },
      contactPhone: { not: phone },
      bloodGroup: { in: recipientGroups },
      AND: [
        donor.alertDistricts.length === 0
          ? { district: donor.district }
          : { district: { in: donor.alertDistricts } },
        donor.alertBloodGroups.length === 0
          ? {}
          : { bloodGroup: { in: donor.alertBloodGroups } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      shortCode: true,
      bloodGroup: true,
      unitsNeeded: true,
      urgency: true,
      hospitalName: true,
      city: true,
      district: true,
      createdAt: true,
      expiresAt: true,
    },
  });

  return rows.map((row) => ({
    shortCode: row.shortCode,
    bloodGroup: row.bloodGroup as BloodGroup,
    unitsNeeded: row.unitsNeeded,
    urgency: row.urgency as Urgency,
    hospitalName: row.hospitalName,
    city: row.city,
    district: row.district,
    createdAt: iso(row.createdAt),
    expiresAt: iso(row.expiresAt),
  }));
}

export async function listEmailAlertCandidates(
  request: BloodRequest,
  limit: number,
): Promise<EmailAlertCandidate[]> {
  if (!(await ready())) return memListEmailAlertCandidates(request, limit);
  const groups = COMPATIBLE_GROUPS[request.bloodGroup] ?? [];
  if (groups.length === 0 || limit <= 0) return [];
  const prisma = getPrisma();
  const now = new Date();
  const cooldownCutoff = new Date(now.getTime() - 90 * DAY_MS);
  const eligibilityCutoff = new Date(now.getTime() - 90 * DAY_MS);
  const activeCutoff = new Date(now.getTime() - 180 * DAY_MS);
  const suppressed = await prisma.emailSuppression.findMany({
    select: { email: true },
  });
  const conditions: Prisma.DonorWhereInput[] = [
    {
      OR: [
        { alertDistricts: { isEmpty: true }, district: request.district },
        { alertDistricts: { has: request.district } },
      ],
    },
    { isAvailable: true },
    { emailOptIn: true },
    { email: { not: null } },
    { NOT: { email: "" } },
    { bloodGroup: { in: groups } },
    { phone: { not: request.contactPhone } },
    {
      OR: [
        { lastDonatedAt: null },
        { lastDonatedAt: { lte: cooldownCutoff } },
      ],
    },
    { OR: [{ age: null }, { age: { gte: 18, lte: 65 } }] },
    { OR: [{ weightKg: null }, { weightKg: { gte: 50 } }] },
    { OR: [{ healthOk: null }, { healthOk: true }] },
    {
      OR: [
        { eligibilityConfirmedAt: null },
        { eligibilityConfirmedAt: { gt: eligibilityCutoff } },
      ],
    },
    { lastConfirmedAt: { gt: activeCutoff } },
    {
      OR: [
        { alertBloodGroups: { isEmpty: true } },
        { alertBloodGroups: { has: request.bloodGroup } },
      ],
    },
  ];
  if (suppressed.length > 0) {
    conditions.push({
      email: {
        notIn: suppressed.map((row) => row.email),
        mode: "insensitive",
      },
    });
  }
  const rows = await prisma.donor.findMany({
    where: { AND: conditions },
    select: {
      phone: true,
      email: true,
      bloodGroup: true,
      district: true,
      availabilitySchedule: true,
    },
    orderBy: [
      { lastDonatedAt: { sort: "asc", nulls: "first" } },
      { createdAt: "asc" },
    ],
    take: Math.max(1, limit * 10),
  });
  // The SQL limit oversamples (10x) because the in-memory schedule filter
  // below may drop rows; without it a district with thousands of donors
  // would load every compatible donor for a single email alert.

  const scheduleAtMs = Date.parse(request.createdAt);
  const scheduleAt = Number.isFinite(scheduleAtMs)
    ? new Date(scheduleAtMs)
    : new Date();
  const mapped = rows.map((row) => ({
    phone: row.phone,
    email: row.email ?? "",
    blood_group: row.bloodGroup as BloodGroup,
    district: row.district,
    availability_schedule: row.availabilitySchedule as unknown,
  }));
  const scheduleFiltered = applyScheduleFilter(
    mapped,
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
  const prisma = getPrisma();
  const claimed: string[] = [];
  for (const target of targets) {
    const result = await prisma.donorEmailAlert.createMany({
      data: [
        {
          id: makeId(),
          requestId,
          phone: target.phone,
          email: target.email,
        },
      ],
      skipDuplicates: true,
    });
    if (result.count > 0) claimed.push(target.email);
  }
  return claimed;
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
  const data: Prisma.DonorEmailAlertUpdateManyMutationInput = {
    status: ok ? "SENT" : "FAILED",
    error: error?.slice(0, 500) ?? null,
  };
  if (messageId !== undefined && messageId !== null) {
    data.messageId = messageId.slice(0, 160);
  }
  await getPrisma().donorEmailAlert.updateMany({
    where: { requestId, email },
    data,
  });
}

export interface EmailAlertDeliverySummary {
  total: number;
  sent: number;
  failed: number;
}

export async function getEmailAlertDeliverySummary(): Promise<EmailAlertDeliverySummary> {
  if (!(await ready())) return memGetEmailAlertDeliverySummary();
  const prisma = getPrisma();
  const [total, sent, failed] = await Promise.all([
    prisma.donorEmailAlert.count(),
    prisma.donorEmailAlert.count({ where: { status: "SENT" } }),
    prisma.donorEmailAlert.count({ where: { status: "FAILED" } }),
  ]);
  return { total, sent, failed };
}

/**
 * Claim a batch of donors for one request. The unique (request_id, phone, channel)
 * index makes this idempotent: a retry, a double POST or a webhook replay can
 * never send the same donor a second alert for the same request.
 */
export async function claimDonorAlerts(
  requestId: string,
  targets: Array<{ phone: string; channel: DonorAlertChannel }>,
): Promise<Array<{ phone: string; channel: DonorAlertChannel }>> {
  if (targets.length === 0) return [];
  if (!(await ready())) return memClaimDonorAlerts(requestId, targets);
  const prisma = getPrisma();
  const claimed: Array<{ phone: string; channel: DonorAlertChannel }> = [];
  for (const target of targets) {
    const result = await prisma.donorAlert.createMany({
      data: [
        {
          id: makeId(),
          requestId,
          phone: target.phone,
          channel: target.channel,
        },
      ],
      skipDuplicates: true,
    });
    if (result.count > 0) {
      claimed.push({ phone: target.phone, channel: target.channel });
    }
  }
  return claimed;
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
    const result = await getPrisma().alertDispatch.createMany({
      data: [{ id: makeId(), idempotencyKey: key }],
      skipDuplicates: true,
    });
    // Keep the in-memory store in sync so a replay in this process is
    // deduped even without another database round trip.
    memClaimAlertDispatch(key);
    return result.count > 0;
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
  const errorValue = error?.slice(0, 500) ?? null;
  const isTelegramOrDiscord =
    channel === "TELEGRAM" || channel === "DISCORD";
  const data: Prisma.DonorAlertUpdateManyMutationInput = {
    status: ok ? "SENT" : "FAILED",
    error: errorValue,
  };
  if (messageId !== undefined && messageId !== null) {
    data.messageId = messageId.slice(0, 120);
  }
  if (channel !== undefined && channel !== null) data.channel = channel;
  // A successful (re)send supersedes any stale failed delivery status
  // reported by Meta for the previous attempt. Telegram and Discord have
  // no later delivery callback, so their send result is the final one.
  if (isTelegramOrDiscord) {
    data.deliveryStatus = ok ? "sent" : "failed";
    data.deliveryError = ok ? null : errorValue;
    data.deliveryUpdatedAt = new Date();
  } else if (ok) {
    data.deliveryStatus = null;
    data.deliveryError = null;
    data.deliveryUpdatedAt = null;
  }
  if (retry) {
    data.retryCount = { increment: 1 };
    data.lastRetryAt = new Date();
    data.lastRetryError = errorValue;
  }
  await getPrisma().donorAlert.updateMany({
    where: {
      requestId,
      phone,
      ...(channel !== undefined && channel !== null ? { channel } : {}),
    },
    data,
  });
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
  if (inMemory) {
    return memRecordDonorResponse(requestId, normalized, response);
  }
  const prisma = getPrisma();
  const existing = await prisma.donorAlert.findFirst({
    where: { requestId, phone: normalized },
    select: { donorResponse: true, createdAt: true },
  });
  const wasOffered = existing?.donorResponse === "OFFERED";
  const alertCreatedAt = existing?.createdAt ?? null;
  const updated = await prisma.donorAlert.updateMany({
    where: { requestId, phone: normalized },
    data: { donorResponse: response, respondedAt: new Date() },
  });
  const ok = updated.count > 0;
  if (ok && response === "OFFERED" && !wasOffered) {
    await recordDonorOffer(normalized).catch(() => undefined);
    if (alertCreatedAt) {
      const ms = Date.now() - alertCreatedAt.getTime();
      try {
        const donor = await prisma.donor.findFirst({
          where: { OR: [{ phone: normalized }, { waId: normalized }] },
          select: { id: true, responseCount: true, avgResponseTimeMs: true },
        });
        if (donor) {
          const count = donor.responseCount ?? 0;
          const avg =
            ((Number(donor.avgResponseTimeMs ?? 0) * count) + ms) /
            (count + 1);
          await prisma.donor.update({
            where: { id: donor.id },
            data: {
              responseTimeMs: BigInt(Math.round(ms)),
              responseCount: count + 1,
              avgResponseTimeMs: BigInt(Math.round(avg)),
            },
          });
        }
      } catch {
        // Best effort, as before.
      }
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
  const prisma = getPrisma();
  const matches = await prisma.donorAlert.findMany({
    where: { requestId, phone: normalized, donorResponse: "OFFERED" },
    select: { id: true, checkedInAt: true, checkInProofFileName: true },
  });
  for (const row of matches) {
    await prisma.donorAlert.update({
      where: { id: row.id },
      data: {
        checkedInAt: row.checkedInAt ?? new Date(),
        checkInProofFileName: proofFileName ?? row.checkInProofFileName,
      },
    });
  }
  return matches.length > 0;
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
  await getPrisma().donorAlert.updateMany({
    where: { requestId, phone: normalized },
    data: { donorResponse: "PENDING", respondedAt: new Date() },
  });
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
  const prisma = getPrisma();
  const donors = await prisma.donor.findMany({
    where: { waId: normalized },
    select: { phone: true },
  });
  const phones = [normalized, ...donors.map((row) => row.phone)];
  const alerts = await prisma.donorAlert.findMany({
    where: { phone: { in: phones }, donorResponse: "PENDING" },
    orderBy: { createdAt: "desc" },
    select: { requestId: true, phone: true, messageId: true },
  });
  if (alerts.length === 0) return null;
  const requests = await prisma.bloodRequest.findMany({
    where: {
      id: { in: alerts.map((row) => row.requestId) },
      status: "ACTIVE",
      expiresAt: { gt: new Date() },
    },
    select: {
      id: true,
      shortCode: true,
      requesterWaId: true,
      contactPhone: true,
      bloodGroup: true,
      hospitalName: true,
      city: true,
    },
  });
  const byId = new Map(requests.map((row) => [row.id, row]));
  for (const alert of alerts) {
    const request = byId.get(alert.requestId);
    if (!request) continue;
    return {
      requestId: alert.requestId,
      phone: alert.phone,
      messageId: alert.messageId,
      shortCode: request.shortCode,
      requesterWaId: request.requesterWaId,
      contactPhone: request.contactPhone,
      bloodGroup: request.bloodGroup as BloodGroup,
      hospitalName: request.hospitalName,
      city: request.city,
    };
  }
  return null;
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
  const row = await getPrisma().donorAlert.findFirst({
    where: { messageId },
    select: { requestId: true, phone: true },
  });
  return row ? { requestId: row.requestId, phone: row.phone } : null;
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
  const prisma = getPrisma();
  // A Telegram donor replies from a chat id, not from their phone, so the
  // donor row's wa_id has to match too.
  const donors = await prisma.donor.findMany({
    where: { waId: normalized },
    select: { phone: true },
  });
  const phones = [normalized, ...donors.map((row) => row.phone)];
  const alerts = await prisma.donorAlert.findMany({
    where: { phone: { in: phones } },
    orderBy: { createdAt: "desc" },
    select: { requestId: true, phone: true, messageId: true },
  });
  if (alerts.length === 0) return null;
  const requests = await prisma.bloodRequest.findMany({
    where: {
      id: { in: alerts.map((row) => row.requestId) },
      status: "ACTIVE",
      expiresAt: { gt: new Date() },
    },
    select: {
      id: true,
      shortCode: true,
      requesterWaId: true,
      contactPhone: true,
      bloodGroup: true,
      hospitalName: true,
      city: true,
    },
  });
  const byId = new Map(requests.map((row) => [row.id, row]));
  for (const alert of alerts) {
    const request = byId.get(alert.requestId);
    if (!request) continue;
    return {
      requestId: alert.requestId,
      phone: alert.phone,
      messageId: alert.messageId,
      shortCode: request.shortCode,
      requesterWaId: request.requesterWaId,
      contactPhone: request.contactPhone,
      bloodGroup: request.bloodGroup,
      hospitalName: request.hospitalName,
      city: request.city,
    };
  }
  return null;
}

/**
 * Donors who offered to donate for a request, oldest first.
 */
export async function listDonorResponses(
  requestId: string,
): Promise<Array<{ phone: string; respondedAt: string | null }>> {
  if (!(await ready())) return memListDonorResponses(requestId);
  const rows = await getPrisma().donorAlert.findMany({
    where: { requestId, donorResponse: "OFFERED" },
    orderBy: { respondedAt: { sort: "asc", nulls: "last" } },
    select: { phone: true, respondedAt: true },
  });
  return rows.map((row) => ({
    phone: row.phone,
    respondedAt: row.respondedAt ? row.respondedAt.toISOString() : null,
  }));
}

/**
 * Count of donors who offered to donate for a request.
 */
export async function countDonorResponses(requestId: string): Promise<number> {
  if (!(await ready())) return memCountDonorResponses(requestId);
  return getPrisma().donorAlert.count({
    where: { requestId, donorResponse: "OFFERED" },
  });
}

export async function recordWhatsAppDelivery(input: {
  messageId: string;
  status: string;
  error: string | null;
  occurredAt: string;
}): Promise<boolean> {
  if (!(await ready())) return memRecordWhatsAppDelivery(input);
  const occurredAt = new Date(input.occurredAt);
  const updated = await getPrisma().donorAlert.updateMany({
    where: {
      messageId: input.messageId,
      OR: [
        { deliveryUpdatedAt: null },
        { deliveryUpdatedAt: { lte: occurredAt } },
      ],
    },
    data: {
      deliveryStatus: input.status.slice(0, 12),
      deliveryError: input.error?.slice(0, 160) ?? null,
      deliveryUpdatedAt: occurredAt,
    },
  });
  return updated.count > 0;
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
  const prisma = getPrisma();
  const [
    tracked,
    sent,
    delivered,
    read,
    failed,
    pending,
    lastFailure,
  ] = await Promise.all([
    prisma.donorAlert.count({ where: { messageId: { not: null } } }),
    prisma.donorAlert.count({ where: { deliveryStatus: "sent" } }),
    prisma.donorAlert.count({ where: { deliveryStatus: "delivered" } }),
    prisma.donorAlert.count({ where: { deliveryStatus: "read" } }),
    prisma.donorAlert.count({ where: { deliveryStatus: "failed" } }),
    prisma.donorAlert.count({
      where: { messageId: { not: null }, deliveryStatus: null },
    }),
    prisma.donorAlert.findFirst({
      where: { deliveryStatus: "failed" },
      orderBy: { deliveryUpdatedAt: { sort: "desc", nulls: "last" } },
      select: { deliveryError: true, deliveryUpdatedAt: true },
    }),
  ]);
  return {
    tracked,
    sent,
    delivered,
    read,
    failed,
    pending,
    lastFailure:
      lastFailure?.deliveryUpdatedAt
        ? {
            error: lastFailure.deliveryError,
            at: iso(lastFailure.deliveryUpdatedAt),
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
  const rows = await getPrisma().donorAlert.findMany({
    where: { requestId },
    select: {
      channel: true,
      messageId: true,
      deliveryStatus: true,
      status: true,
    },
  });
  let tracked = 0;
  let sent = 0;
  let delivered = 0;
  let read = 0;
  let failed = 0;
  let pending = 0;
  const byChannel: Partial<Record<DonorAlertChannel, ChannelDeliveryCounts>> = {};
  for (const row of rows) {
    const hasMessage = row.messageId !== null;
    if (hasMessage) tracked++;
    if (row.deliveryStatus === "sent") sent++;
    if (row.deliveryStatus === "delivered") delivered++;
    if (row.deliveryStatus === "read") read++;
    if (row.status === "FAILED") failed++;
    if (hasMessage && row.deliveryStatus === null) pending++;
    const channel = row.channel as DonorAlertChannel;
    const counts = byChannel[channel] ?? {
      tracked: 0,
      sent: 0,
      failed: 0,
      pending: 0,
    };
    if (hasMessage) counts.tracked++;
    if (row.deliveryStatus === "sent") counts.sent++;
    if (row.status === "FAILED" || row.deliveryStatus === "failed") {
      counts.failed++;
    }
    if (hasMessage && row.deliveryStatus === null) counts.pending++;
    byChannel[channel] = counts;
  }
  return {
    tracked,
    sent,
    delivered,
    read,
    failed,
    pending,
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

async function requestLookup(ids: string[]) {
  if (ids.length === 0) return new Map<string, { shortCode: string; status: string; expiresAt: Date }>();
  const rows = await getPrisma().bloodRequest.findMany({
    where: { id: { in: ids } },
    select: { id: true, shortCode: true, status: true, expiresAt: true },
  });
  return new Map(rows.map((row) => [row.id, row]));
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
  const where: Prisma.DonorAlertWhereInput = {
    OR: [{ status: "FAILED" }, { deliveryStatus: "failed" }],
  };
  if (filters?.channel && filters.channel !== "ALL") {
    where.channel = filters.channel;
  }
  if (filters?.from || filters?.to) {
    const createdAt: { gte?: Date; lte?: Date } = {};
    if (filters.from) createdAt.gte = new Date(filters.from);
    if (filters.to) createdAt.lte = new Date(filters.to);
    where.createdAt = createdAt;
  }
  const rows = await getPrisma().donorAlert.findMany({
    where,
    orderBy: { createdAt: "desc" },
  });
  const requests = await requestLookup(rows.map((row) => row.requestId));
  const retryLimit = Number(process.env.DONOR_ALERT_RETRY_LIMIT ?? 3);
  const now = new Date();
  const retryable = filters?.state === "retryable";
  const result: FailedDonorAlert[] = [];
  for (const row of rows) {
    const request = requests.get(row.requestId);
    if (retryable) {
      if (!request) continue;
      if (request.status !== "ACTIVE") continue;
      if (request.expiresAt <= now) continue;
      if (row.retryCount >= retryLimit) continue;
    }
    result.push({
      requestId: row.requestId,
      shortCode: request?.shortCode ?? null,
      requestStatus: request?.status ?? null,
      phone: row.phone,
      channel: row.channel as DonorAlertChannel,
      error: row.error,
      deliveryStatus: row.deliveryStatus,
      deliveryError: row.deliveryError,
      retryCount: row.retryCount,
      lastRetryError: row.lastRetryError,
      createdAt: iso(row.createdAt),
    });
    if (result.length >= limit) break;
  }
  return result;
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
  const where: Prisma.DonorAlertWhereInput = {};
  if (filters?.channel && filters.channel !== "ALL") {
    where.channel = filters.channel;
  }
  if (filters?.status && filters.status !== "ALL") {
    where.status = filters.status;
  }
  if (filters?.from || filters?.to) {
    const createdAt: { gte?: Date; lte?: Date } = {};
    if (filters.from) createdAt.gte = new Date(filters.from);
    if (filters.to) createdAt.lte = new Date(filters.to);
    where.createdAt = createdAt;
  }
  const rows = await getPrisma().donorAlert.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  const requests = await requestLookup(rows.map((row) => row.requestId));
  return rows.map((row) => {
    const request = requests.get(row.requestId);
    return {
      requestId: row.requestId,
      shortCode: request?.shortCode ?? null,
      requestStatus: request?.status ?? null,
      phone: row.phone,
      channel: row.channel as DonorAlertChannel,
      status: row.status,
      error: row.error,
      deliveryStatus: row.deliveryStatus,
      deliveryError: row.deliveryError,
      retryCount: row.retryCount,
      lastRetryError: row.lastRetryError,
      createdAt: iso(row.createdAt),
    };
  });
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
  const prisma = getPrisma();
  const retryLimit = Number(process.env.DONOR_ALERT_RETRY_LIMIT ?? 3);
  const alerts = await prisma.donorAlert.findMany({
    where: {
      OR: [{ status: "FAILED" }, { deliveryStatus: "failed" }],
      retryCount: { lt: retryLimit },
    },
    orderBy: { createdAt: "asc" },
  });
  if (alerts.length === 0) return [];
  const requests = await prisma.bloodRequest.findMany({
    where: {
      id: { in: alerts.map((row) => row.requestId) },
      status: "ACTIVE",
      expiresAt: { gt: new Date() },
    },
    select: {
      id: true,
      shortCode: true,
      bloodGroup: true,
      component: true,
      unitsNeeded: true,
      hospitalName: true,
      city: true,
      district: true,
    },
  });
  const requestById = new Map(requests.map((row) => [row.id, row]));
  const donors = await prisma.donor.findMany({
    where: { phone: { in: [...new Set(alerts.map((row) => row.phone))] } },
    select: { phone: true, waId: true, discordUserId: true },
  });
  const donorByPhone = new Map(donors.map((row) => [row.phone, row]));
  const result: Array<{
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
  }> = [];
  for (const alert of alerts) {
    const request = requestById.get(alert.requestId);
    if (!request) continue;
    const donor = donorByPhone.get(alert.phone);
    result.push({
      requestId: alert.requestId,
      shortCode: request.shortCode,
      phone: alert.phone,
      waId: donor?.waId ?? null,
      discordUserId: donor?.discordUserId ?? null,
      bloodGroup: request.bloodGroup,
      component: request.component ?? "WHOLE_BLOOD",
      unitsNeeded: request.unitsNeeded,
      hospitalName: request.hospitalName,
      city: request.city,
      district: request.district,
      origin: "",
      channel: alert.channel as DonorAlertChannel,
    });
    if (result.length >= limit) break;
  }
  return result;
}
