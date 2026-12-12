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
import { getPool, ready, iso } from "../client";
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

/** Historical requests the forecast job aggregates. Newest history first is not promised. */
export async function listRequestHistoryForForecast(
  sinceIso: string,
): Promise<DemandHistoryPoint[]> {
  if (!(await ready())) return memListRequestHistoryForForecast(sinceIso);
  const { rows } = await getPool().query<{
    district: string;
    blood_group: BloodGroup;
    units_needed: number;
    created_at: Date;
  }>(
    `SELECT district, blood_group, units_needed, created_at
       FROM blood_requests
      WHERE created_at >= $1::timestamptz`,
    [sinceIso],
  );
  return rows.map((row) => ({
    district: row.district,
    bloodGroup: row.blood_group,
    unitsNeeded: row.units_needed,
    createdAt: iso(row.created_at),
  }));
}

interface DemandForecastRow {
  id: string;
  district: string;
  blood_group: BloodGroup;
  predicted_requests: number;
  predicted_units: number;
  baseline_requests_per_week: number;
  recent_requests_per_week: number;
  seasonal_factor: number;
  spike_ratio: number;
  is_spike: boolean;
  sample_size: number;
  confidence: DemandConfidence;
  horizon_days: number;
  generated_at: Date;
}

function mapForecast(row: DemandForecastRow): SavedDemandForecast {
  return {
    id: row.id,
    district: row.district,
    bloodGroup: row.blood_group,
    predictedRequests: row.predicted_requests,
    predictedUnits: row.predicted_units,
    baselineRequestsPerWeek: row.baseline_requests_per_week,
    recentRequestsPerWeek: row.recent_requests_per_week,
    seasonalFactor: row.seasonal_factor,
    spikeRatio: row.spike_ratio,
    isSpike: row.is_spike,
    sampleSize: row.sample_size,
    confidence: row.confidence,
    horizonDays: row.horizon_days,
    generatedAt: iso(row.generated_at),
  };
}

/** Persist one forecast snapshot per cell. Returns the rows with their ids. */
export async function saveDemandForecasts(
  forecasts: DemandForecast[],
): Promise<SavedDemandForecast[]> {
  if (forecasts.length === 0) return [];
  if (!(await ready())) return memSaveDemandForecasts(forecasts);
  const { rows } = await getPool().query<DemandForecastRow>(
    `INSERT INTO demand_forecasts (
       id, district, blood_group, predicted_requests, predicted_units,
       baseline_requests_per_week, recent_requests_per_week, seasonal_factor,
       spike_ratio, is_spike, sample_size, confidence, horizon_days, generated_at
     )
     SELECT gen_random_uuid(), t.district, t.blood_group, t.predicted_requests,
            t.predicted_units, t.baseline_requests_per_week,
            t.recent_requests_per_week, t.seasonal_factor, t.spike_ratio,
            t.is_spike, t.sample_size, t.confidence, t.horizon_days, t.generated_at
       FROM unnest(
         $1::varchar[], $2::varchar[], $3::integer[], $4::integer[],
         $5::double precision[], $6::double precision[], $7::double precision[],
         $8::double precision[], $9::boolean[], $10::integer[], $11::varchar[],
         $12::integer[], $13::timestamptz[]
       ) AS t(district, blood_group, predicted_requests, predicted_units,
              baseline_requests_per_week, recent_requests_per_week,
              seasonal_factor, spike_ratio, is_spike, sample_size,
              confidence, horizon_days, generated_at)
     RETURNING *`,
    [
      forecasts.map((f) => f.district),
      forecasts.map((f) => f.bloodGroup),
      forecasts.map((f) => f.predictedRequests),
      forecasts.map((f) => f.predictedUnits),
      forecasts.map((f) => f.baselineRequestsPerWeek),
      forecasts.map((f) => f.recentRequestsPerWeek),
      forecasts.map((f) => f.seasonalFactor),
      forecasts.map((f) => f.spikeRatio),
      forecasts.map((f) => f.isSpike),
      forecasts.map((f) => f.sampleSize),
      forecasts.map((f) => f.confidence),
      forecasts.map((f) => f.horizonDays),
      forecasts.map((f) => f.generatedAt),
    ],
  );
  return rows.map(mapForecast);
}

/** The newest snapshot for each district/blood-group cell, spikes first. */
export async function listLatestDemandForecasts(
  limit = 100,
): Promise<SavedDemandForecast[]> {
  if (!(await ready())) return memListLatestDemandForecasts(limit);
  const { rows } = await getPool().query<DemandForecastRow>(
    `SELECT DISTINCT ON (district, blood_group) *
       FROM demand_forecasts
      ORDER BY district ASC, blood_group ASC, generated_at DESC`,
  );
  return rows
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

  const { rows } = await getPool().query<{
    phone: string;
    wa_id: string | null;
    discord_user_id: string | null;
    telegram_user_id: string | null;
    alert_platform: string | null;
    blood_group: BloodGroup;
    district: string;
    last_donated_at: Date | null;
    created_at: Date;
    whatsapp_opt_in: boolean;
  }>(
    `SELECT phone, wa_id, discord_user_id, telegram_user_id, alert_platform,
            blood_group, district, last_donated_at, created_at, whatsapp_opt_in
       FROM donors d
      WHERE predictive_opt_in
        AND (
              (cardinality(alert_districts) = 0 AND district = $1)
           OR (cardinality(alert_districts) > 0 AND $1 = ANY(alert_districts))
            )
        AND is_available
        AND blood_group = ANY($2::text[])
        AND (last_donated_at IS NULL OR last_donated_at <= now() - interval '90 days')
        AND last_confirmed_at > now() - interval '180 days'
        AND (cardinality(alert_blood_groups) = 0 OR $3 = ANY(alert_blood_groups))
        AND NOT EXISTS (
              SELECT 1 FROM predictive_alerts pa
               WHERE pa.donor_phone = d.phone
                 AND pa.status = 'SENT'
                 AND pa.created_at > $4::timestamptz - ($5::integer * interval '1 day')
            )
        AND (
              SELECT count(*) FROM predictive_alerts pa
               WHERE pa.donor_phone = d.phone
                 AND pa.status = 'SENT'
                 AND pa.created_at > $4::timestamptz - ($6::integer * interval '1 day')
            ) < $7::integer
        AND NOT EXISTS (
              SELECT 1 FROM predictive_alerts pa
               WHERE pa.forecast_id = $8::uuid AND pa.donor_phone = d.phone
                 AND pa.status = 'SENT'
            )
      ORDER BY last_donated_at NULLS FIRST, created_at ASC`,
    [
      forecast.district,
      groups,
      forecast.bloodGroup,
      new Date(now).toISOString(),
      caps.minIntervalDays,
      caps.windowDays,
      caps.maxPerWindow,
      forecast.id,
    ],
  );

  const candidates: PredictiveAlertCandidate[] = [];
  for (const row of rows) {
    const pref = row.alert_platform;
    const include = (platform: PredictiveChannel) => !pref || pref === platform;
    const base = {
      phone: row.phone,
      discordUserId: row.discord_user_id,
      telegramUserId: row.telegram_user_id,
      bloodGroup: row.blood_group,
      district: row.district,
    };
    if (
      include("WHATSAPP") &&
      row.whatsapp_opt_in &&
      row.wa_id &&
      !row.wa_id.startsWith("tg:") &&
      !row.wa_id.startsWith("web:")
    ) {
      candidates.push({ ...base, waId: row.wa_id, channel: "WHATSAPP" });
    }
    if (include("TELEGRAM") && (row.wa_id?.startsWith("tg:") || row.telegram_user_id)) {
      candidates.push({
        ...base,
        waId: row.wa_id?.startsWith("tg:")
          ? row.wa_id
          : row.telegram_user_id
            ? `tg:${row.telegram_user_id}`
            : null,
        channel: "TELEGRAM",
      });
    }
    if (include("DISCORD") && row.discord_user_id) {
      candidates.push({ ...base, waId: row.wa_id, channel: "DISCORD" });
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
  const { rows } = await getPool().query<{
    donor_phone: string;
    channel: PredictiveChannel;
  }>(
    `INSERT INTO predictive_alerts (id, forecast_id, donor_phone, district, blood_group, channel, status)
     SELECT gen_random_uuid(), $1::uuid, t.phone, $2, $3, t.channel, 'PENDING'
       FROM unnest($4::varchar[], $5::varchar[]) AS t(phone, channel)
     ON CONFLICT (forecast_id, donor_phone, channel) WHERE forecast_id IS NOT NULL
     DO UPDATE SET status = 'PENDING', error = NULL, created_at = now()
      WHERE predictive_alerts.status = 'FAILED'
         OR (predictive_alerts.status = 'PENDING'
             AND predictive_alerts.created_at < now() - ($6::integer * interval '1 minute'))
     RETURNING donor_phone, channel`,
    [
      forecast.id,
      forecast.district,
      forecast.bloodGroup,
      targets.map((t) => t.phone),
      targets.map((t) => t.channel),
      PREDICTIVE_CLAIM_STALE_MINUTES,
    ],
  );
  return rows.map((row) => ({ phone: row.donor_phone, channel: row.channel }));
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
  await getPool().query(
    `UPDATE predictive_alerts
        SET status = $4::varchar, error = $5
      WHERE forecast_id = $1::uuid AND donor_phone = $2 AND channel = $3`,
    [forecastId, phone, channel, ok ? "SENT" : "FAILED", error?.slice(0, 500) ?? null],
  );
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
  const { rowCount } = await getPool().query(
    `UPDATE predictive_alerts
        SET donor_response = $2::varchar, responded_at = now()
      WHERE id = (
              SELECT id FROM predictive_alerts
               WHERE donor_phone = $1
                 AND status = 'SENT'
                 AND created_at > now() - ($3::integer * interval '1 day')
                 AND donor_response IS NULL
               ORDER BY created_at DESC
               LIMIT 1
            )`,
    [phone, response, PREDICTIVE_RESPONSE_WINDOW_DAYS],
  );
  return (rowCount ?? 0) > 0;
}

/** Alert-to-response conversion for predictive alerts, overall and per cell. */
export async function getPredictiveAlertMetrics(): Promise<PredictiveAlertMetrics> {
  if (!(await ready())) return memGetPredictiveAlertMetrics();
  const [{ rows: totals }, { rows: cells }] = await Promise.all([
    getPool().query<{
      sent: string;
      failed: string;
      offered: string;
      declined: string;
    }>(
      `SELECT
         count(*) FILTER (WHERE status = 'SENT')::text AS sent,
         count(*) FILTER (WHERE status = 'FAILED')::text AS failed,
         count(*) FILTER (WHERE status = 'SENT' AND donor_response = 'OFFERED')::text AS offered,
         count(*) FILTER (WHERE status = 'SENT' AND donor_response = 'DECLINED')::text AS declined
       FROM predictive_alerts`,
    ),
    getPool().query<{
      district: string;
      blood_group: string;
      sent: string;
      offered: string;
      declined: string;
    }>(
      `SELECT district, blood_group,
         count(*)::text AS sent,
         count(*) FILTER (WHERE donor_response = 'OFFERED')::text AS offered,
         count(*) FILTER (WHERE donor_response = 'DECLINED')::text AS declined
       FROM predictive_alerts
      WHERE status = 'SENT'
      GROUP BY district, blood_group
      ORDER BY district ASC, blood_group ASC`,
    ),
  ]);
  const total = totals[0];
  const sent = Number(total?.sent ?? 0);
  const offered = Number(total?.offered ?? 0);
  const declined = Number(total?.declined ?? 0);
  return {
    sent,
    failed: Number(total?.failed ?? 0),
    offered,
    declined,
    responded: offered + declined,
    conversionRate: rate(offered, sent),
    responseRate: rate(offered + declined, sent),
    byDistrictBloodGroup: cells.map((row) => {
      const cellSent = Number(row.sent ?? 0);
      const cellOffered = Number(row.offered ?? 0);
      return {
        district: row.district,
        bloodGroup: row.blood_group,
        sent: cellSent,
        offered: cellOffered,
        declined: Number(row.declined ?? 0),
        conversionRate: rate(cellOffered, cellSent),
      };
    }),
  };
}
