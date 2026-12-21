import { COMPATIBLE_DONORS as COMPATIBLE_GROUPS } from "@/shared/blood-logic";
import type { BloodGroup } from "@/shared/types";
import {
  PREDICTIVE_ALERT_CAPS,
  PREDICTIVE_CLAIM_STALE_MINUTES,
  PREDICTIVE_RESPONSE_WINDOW_DAYS,
  type DemandForecast,
  type DemandConfidence,
  type DemandHistoryPoint,
  type PredictiveAlertCaps,
} from "@/shared/demand-forecast";
import { makeId } from "@/shared/utils";
import { ready, iso } from "../client";
import { getPrisma } from "../prisma";
import {
  memClaimPredictiveAlerts,
  memGetPredictiveAlertMetrics,
  memListLatestDemandForecasts,
  memListPredictiveCandidates,
  memListRequestHistoryForForecast,
  memMarkPredictiveAlert,
  memRecordPredictiveResponse,
  memSaveDemandForecasts,
} from "../memory";

export type PredictiveChannel = "WHATSAPP" | "TELEGRAM" | "DISCORD";

export interface SavedDemandForecast extends DemandForecast {
  id: string;
}

export interface PredictiveAlertCandidate {
  phone: string;
  waId: string | null;
  discordUserId: string | null;
  telegramUserId: string | null;
  /** The donor's own blood group. */
  bloodGroup: BloodGroup;
  district: string;
  channel: PredictiveChannel;
}

export interface PredictiveMetricCell {
  district: string;
  bloodGroup: string;
  sent: number;
  offered: number;
  declined: number;
  /** Offered divided by sent for this cell; 0 when nothing was sent. */
  conversionRate: number;
}

export interface PredictiveAlertMetrics {
  sent: number;
  failed: number;
  offered: number;
  declined: number;
  responded: number;
  /** Offered / sent across all predictive alerts; 0 when sent is 0. */
  conversionRate: number;
  /** (Offered + declined) / sent; 0 when sent is 0. */
  responseRate: number;
  byDistrictBloodGroup: PredictiveMetricCell[];
}

function rate(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 1000) / 1000;
}

const DAY_MS = 86_400_000;

/** Historical requests the forecast job aggregates. Newest history first is not promised. */
export async function listRequestHistoryForForecast(
  sinceIso: string,
): Promise<DemandHistoryPoint[]> {
  if (!(await ready())) return memListRequestHistoryForForecast(sinceIso);
  const rows = await getPrisma().bloodRequest.findMany({
    where: { createdAt: { gte: new Date(sinceIso) } },
    select: {
      district: true,
      bloodGroup: true,
      unitsNeeded: true,
      createdAt: true,
    },
  });
  return rows.map((row) => ({
    district: row.district,
    bloodGroup: row.bloodGroup as BloodGroup,
    unitsNeeded: row.unitsNeeded,
    createdAt: iso(row.createdAt),
  }));
}

interface ForecastLike {
  id: string;
  district: string;
  bloodGroup: string;
  predictedRequests: number;
  predictedUnits: number;
  baselineRequestsPerWeek: number;
  recentRequestsPerWeek: number;
  seasonalFactor: number;
  spikeRatio: number;
  isSpike: boolean;
  sampleSize: number;
  confidence: string;
  horizonDays: number;
  generatedAt: Date;
}

function mapForecast(row: ForecastLike): SavedDemandForecast {
  return {
    id: row.id,
    district: row.district,
    bloodGroup: row.bloodGroup as BloodGroup,
    predictedRequests: row.predictedRequests,
    predictedUnits: row.predictedUnits,
    baselineRequestsPerWeek: row.baselineRequestsPerWeek,
    recentRequestsPerWeek: row.recentRequestsPerWeek,
    seasonalFactor: row.seasonalFactor,
    spikeRatio: row.spikeRatio,
    isSpike: row.isSpike,
    sampleSize: row.sampleSize,
    confidence: row.confidence as DemandConfidence,
    horizonDays: row.horizonDays,
    generatedAt: iso(row.generatedAt),
  };
}

/** Persist one forecast snapshot per cell. Returns the rows with their ids. */
export async function saveDemandForecasts(
  forecasts: DemandForecast[],
): Promise<SavedDemandForecast[]> {
  if (forecasts.length === 0) return [];
  if (!(await ready())) return memSaveDemandForecasts(forecasts);
  const prisma = getPrisma();
  const rows = [];
  for (const forecast of forecasts) {
    rows.push(
      await prisma.demandForecast.create({
        data: {
          id: makeId(),
          district: forecast.district,
          bloodGroup: forecast.bloodGroup,
          predictedRequests: forecast.predictedRequests,
          predictedUnits: forecast.predictedUnits,
          baselineRequestsPerWeek: forecast.baselineRequestsPerWeek,
          recentRequestsPerWeek: forecast.recentRequestsPerWeek,
          seasonalFactor: forecast.seasonalFactor,
          spikeRatio: forecast.spikeRatio,
          isSpike: forecast.isSpike,
          sampleSize: forecast.sampleSize,
          confidence: forecast.confidence,
          horizonDays: forecast.horizonDays,
          generatedAt: new Date(forecast.generatedAt),
        },
      }),
    );
  }
  return rows.map(mapForecast);
}

/** The newest snapshot for each district/blood-group cell, spikes first. */
export async function listLatestDemandForecasts(
  limit = 100,
): Promise<SavedDemandForecast[]> {
  if (!(await ready())) return memListLatestDemandForecasts(limit);
  const rows = await getPrisma().demandForecast.findMany({
    orderBy: [
      { district: "asc" },
      { bloodGroup: "asc" },
      { generatedAt: "desc" },
    ],
  });
  const latest = new Map<string, ForecastLike>();
  for (const row of rows) {
    const key = `${row.district}\u0000${row.bloodGroup}`;
    if (!latest.has(key)) latest.set(key, row);
  }
  return [...latest.values()]
    .map(mapForecast)
    .sort(
      (a, b) =>
        Number(b.isSpike) - Number(a.isSpike) ||
        b.spikeRatio - a.spikeRatio ||
        b.predictedRequests - a.predictedRequests,
    )
    .slice(0, Math.max(1, limit));
}

/**
 * Donors who opted in to predictive alerts and can help with a forecast
 * cell: compatible blood group, in district (or alerting to it), available,
 * past the 90-day cooldown, and inside the frequency caps. One candidate
 * per transport the donor is linked on. `limit` caps the returned messages,
 * not the donors, so a donor linked on three transports can fill three slots.
 * A donor already SENT an alert for this snapshot is excluded; a PENDING or
 * FAILED claim stays eligible so a crashed/failed send can be retried.
 */
export async function listPredictiveCandidates(
  forecast: SavedDemandForecast,
  limit: number,
  caps: PredictiveAlertCaps = PREDICTIVE_ALERT_CAPS,
  now: number = Date.now(),
): Promise<PredictiveAlertCandidate[]> {
  if (limit <= 0) return [];
  if (!(await ready())) return memListPredictiveCandidates(forecast, limit, caps, now);
  const groups = COMPATIBLE_GROUPS[forecast.bloodGroup] ?? [];
  if (groups.length === 0) return [];

  const prisma = getPrisma();
  const current = new Date();
  const cooldownCutoff = new Date(current.getTime() - 90 * DAY_MS);
  const activeCutoff = new Date(current.getTime() - 180 * DAY_MS);
  const rows = await prisma.donor.findMany({
    where: {
      predictiveOptIn: true,
      OR: [
        { alertDistricts: { isEmpty: true }, district: forecast.district },
        { alertDistricts: { has: forecast.district } },
      ],
      isAvailable: true,
      bloodGroup: { in: groups },
      AND: [
        {
          OR: [
            { lastDonatedAt: null },
            { lastDonatedAt: { lte: cooldownCutoff } },
          ],
        },
        { lastConfirmedAt: { gt: activeCutoff } },
        {
          OR: [
            { alertBloodGroups: { isEmpty: true } },
            { alertBloodGroups: { has: forecast.bloodGroup } },
          ],
        },
      ],
    },
    select: {
      phone: true,
      waId: true,
      discordUserId: true,
      telegramUserId: true,
      alertPlatform: true,
      bloodGroup: true,
      district: true,
      whatsappOptIn: true,
    },
    orderBy: [
      { lastDonatedAt: { sort: "asc", nulls: "first" } },
      { createdAt: "asc" },
    ],
  });
  if (rows.length === 0) return [];

  const phones = rows.map((row) => row.phone);
  const nowDate = new Date(now);
  const intervalCutoff = new Date(
    nowDate.getTime() - caps.minIntervalDays * DAY_MS,
  );
  const windowCutoff = new Date(nowDate.getTime() - caps.windowDays * DAY_MS);
  const lookback = Math.max(caps.minIntervalDays, caps.windowDays);
  const alerts = await prisma.predictiveAlert.findMany({
    where: {
      status: "SENT",
      donorPhone: { in: phones },
      OR: [
        { createdAt: { gt: new Date(nowDate.getTime() - lookback * DAY_MS) } },
        { forecastId: forecast.id },
      ],
    },
    select: { donorPhone: true, createdAt: true, forecastId: true },
  });
  const recentByPhone = new Map<string, Date[]>();
  const sentForForecast = new Set<string>();
  for (const alert of alerts) {
    if (alert.createdAt > intervalCutoff) {
      const list = recentByPhone.get(alert.donorPhone) ?? [];
      list.push(alert.createdAt);
      recentByPhone.set(alert.donorPhone, list);
    }
    if (alert.forecastId === forecast.id) sentForForecast.add(alert.donorPhone);
  }

  const candidates: PredictiveAlertCandidate[] = [];
  for (const row of rows) {
    if (sentForForecast.has(row.phone)) continue;
    if (recentByPhone.has(row.phone)) continue;
    const inWindow = alerts.filter(
      (alert) =>
        alert.donorPhone === row.phone &&
        alert.createdAt > windowCutoff &&
        alert.forecastId !== forecast.id,
    ).length;
    if (inWindow >= caps.maxPerWindow) continue;

    const pref = row.alertPlatform;
    const include = (platform: PredictiveChannel) => !pref || pref === platform;
    const base = {
      phone: row.phone,
      discordUserId: row.discordUserId,
      telegramUserId: row.telegramUserId,
      bloodGroup: row.bloodGroup as BloodGroup,
      district: row.district,
    };
    if (
      include("WHATSAPP") &&
      row.whatsappOptIn &&
      row.waId &&
      !row.waId.startsWith("tg:") &&
      !row.waId.startsWith("web:")
    ) {
      candidates.push({ ...base, waId: row.waId, channel: "WHATSAPP" });
    }
    if (include("TELEGRAM") && (row.waId?.startsWith("tg:") || row.telegramUserId)) {
      candidates.push({
        ...base,
        waId: row.waId?.startsWith("tg:")
          ? row.waId
          : row.telegramUserId
            ? `tg:${row.telegramUserId}`
            : null,
        channel: "TELEGRAM",
      });
    }
    if (include("DISCORD") && row.discordUserId) {
      candidates.push({ ...base, waId: row.waId, channel: "DISCORD" });
    }
  }
  return candidates.slice(0, limit);
}

/**
 * Claim (donor, channel) pairs for one forecast as PENDING. A SENT row is
 * never reclaimed; a FAILED row, or a PENDING row older than
 * PREDICTIVE_CLAIM_STALE_MINUTES (a crashed sender), is reclaimed so the
 * send can be retried. Fresh PENDING claims claim nothing.
 */
export async function claimPredictiveAlerts(
  forecast: SavedDemandForecast,
  targets: Array<{ phone: string; channel: PredictiveChannel }>,
): Promise<Array<{ phone: string; channel: PredictiveChannel }>> {
  if (targets.length === 0) return [];
  if (!(await ready())) return memClaimPredictiveAlerts(forecast, targets);
  const prisma = getPrisma();
  const staleCutoff = new Date(
    Date.now() - PREDICTIVE_CLAIM_STALE_MINUTES * 60_000,
  );
  const claimed: Array<{ phone: string; channel: PredictiveChannel }> = [];
  for (const target of targets) {
    const existing = await prisma.predictiveAlert.findFirst({
      where: {
        forecastId: forecast.id,
        donorPhone: target.phone,
        channel: target.channel,
      },
      select: { id: true, status: true, createdAt: true },
    });
    if (!existing) {
      await prisma.predictiveAlert.create({
        data: {
          id: makeId(),
          forecastId: forecast.id,
          donorPhone: target.phone,
          district: forecast.district,
          bloodGroup: forecast.bloodGroup,
          channel: target.channel,
          status: "PENDING",
        },
      });
      claimed.push({ phone: target.phone, channel: target.channel });
      continue;
    }
    const reclaimable =
      existing.status === "FAILED" ||
      (existing.status === "PENDING" && existing.createdAt < staleCutoff);
    if (!reclaimable) continue;
    await prisma.predictiveAlert.update({
      where: { id: existing.id },
      data: { status: "PENDING", error: null, createdAt: new Date() },
    });
    claimed.push({ phone: target.phone, channel: target.channel });
  }
  return claimed;
}

export async function markPredictiveAlert(
  forecastId: string,
  phone: string,
  channel: PredictiveChannel,
  ok: boolean,
  error?: string,
): Promise<void> {
  if (!(await ready())) {
    memMarkPredictiveAlert(forecastId, phone, channel, ok, error);
    return;
  }
  await getPrisma().predictiveAlert.updateMany({
    where: { forecastId, donorPhone: phone, channel },
    data: {
      status: ok ? "SENT" : "FAILED",
      error: error?.slice(0, 500) ?? null,
    },
  });
}

/**
 * Record a donor's reply ("ready" counts as OFFERED) against their newest
 * SENT predictive alert from the last PREDICTIVE_RESPONSE_WINDOW_DAYS that
 * has no response yet. Returns false when nothing matches, so the caller
 * falls through to the normal reply.
 */
export async function recordPredictiveResponse(
  phone: string,
  response: "OFFERED" | "DECLINED",
): Promise<boolean> {
  if (!(await ready())) return memRecordPredictiveResponse(phone, response);
  const prisma = getPrisma();
  const cutoff = new Date(
    Date.now() - PREDICTIVE_RESPONSE_WINDOW_DAYS * DAY_MS,
  );
  const row = await prisma.predictiveAlert.findFirst({
    where: {
      donorPhone: phone,
      status: "SENT",
      createdAt: { gt: cutoff },
      donorResponse: null,
    },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (!row) return false;
  const updated = await prisma.predictiveAlert.updateMany({
    where: { id: row.id, donorResponse: null },
    data: { donorResponse: response, respondedAt: new Date() },
  });
  return updated.count > 0;
}

/** Alert-to-response conversion for predictive alerts, overall and per cell. */
export async function getPredictiveAlertMetrics(): Promise<PredictiveAlertMetrics> {
  if (!(await ready())) return memGetPredictiveAlertMetrics();
  const prisma = getPrisma();
  const [failed, sentRows] = await Promise.all([
    prisma.predictiveAlert.count({ where: { status: "FAILED" } }),
    prisma.predictiveAlert.findMany({
      where: { status: "SENT" },
      select: { district: true, bloodGroup: true, donorResponse: true },
    }),
  ]);
  let offered = 0;
  let declined = 0;
  const cells = new Map<
    string,
    { district: string; bloodGroup: string; sent: number; offered: number; declined: number }
  >();
  for (const row of sentRows) {
    if (row.donorResponse === "OFFERED") offered++;
    if (row.donorResponse === "DECLINED") declined++;
    const key = `${row.district}\u0000${row.bloodGroup}`;
    let cell = cells.get(key);
    if (!cell) {
      cell = {
        district: row.district,
        bloodGroup: row.bloodGroup,
        sent: 0,
        offered: 0,
        declined: 0,
      };
      cells.set(key, cell);
    }
    cell.sent++;
    if (row.donorResponse === "OFFERED") cell.offered++;
    if (row.donorResponse === "DECLINED") cell.declined++;
  }
  const sent = sentRows.length;
  return {
    sent,
    failed,
    offered,
    declined,
    responded: offered + declined,
    conversionRate: rate(offered, sent),
    responseRate: rate(offered + declined, sent),
    byDistrictBloodGroup: [...cells.values()]
      .sort((a, b) => {
        if (a.district !== b.district) return a.district < b.district ? -1 : 1;
        return a.bloodGroup < b.bloodGroup ? -1 : a.bloodGroup > b.bloodGroup ? 1 : 0;
      })
      .map((cell) => ({
        district: cell.district,
        bloodGroup: cell.bloodGroup,
        sent: cell.sent,
        offered: cell.offered,
        declined: cell.declined,
        conversionRate: rate(cell.offered, cell.sent),
      })),
  };
}
