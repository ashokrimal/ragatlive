import type { BloodGroup } from "@/shared/types";

/**
 * Demand forecasting for blood requests, by district and blood group.
 *
 * This is a deliberately small, deterministic model, not a learned one:
 * the predicted daily rate blends the cell's rate over the last 180 days
 * with its rate over the last 28 days, then applies a day-of-week seasonal
 * index computed from the same 180 days. A cell is a "spike" only when it
 * has enough history to judge (at least 8 requests), the forecast for the
 * horizon is at least 3 requests, and the predicted rate is at least 1.5x
 * the 180-day baseline rate. Thin cells are reported with LOW confidence
 * and never trigger a predictive alert.
 */

export interface DemandHistoryPoint {
  district: string;
  bloodGroup: BloodGroup;
  unitsNeeded: number;
  /** ISO timestamp the request was created. */
  createdAt: string;
}

export type DemandConfidence = "LOW" | "MEDIUM" | "HIGH";

export interface DemandForecast {
  district: string;
  bloodGroup: BloodGroup;
  /** Predicted number of requests over the horizon. */
  predictedRequests: number;
  /** Predicted units, scaled by the cell's average units per request. */
  predictedUnits: number;
  /** Requests per week over the 180-day baseline window. */
  baselineRequestsPerWeek: number;
  /** Requests per week over the last 28 days. */
  recentRequestsPerWeek: number;
  /** Day-of-week seasonal multiplier applied to the blended rate. */
  seasonalFactor: number;
  /** Predicted horizon requests divided by the baseline horizon requests. */
  spikeRatio: number;
  isSpike: boolean;
  /** Requests for this cell inside the lookback window. */
  sampleSize: number;
  confidence: DemandConfidence;
  horizonDays: number;
  generatedAt: string;
}

export const FORECAST_DEFAULT_HORIZON_DAYS = 7;
export const FORECAST_LOOKBACK_DAYS = 365;
export const FORECAST_BASELINE_DAYS = 180;
export const FORECAST_RECENT_DAYS = 28;
export const FORECAST_MIN_SAMPLE_FOR_SPIKE = 8;
export const FORECAST_MIN_PREDICTED_FOR_SPIKE = 3;
export const FORECAST_SPIKE_RATIO = 1.5;

/** Frequency caps for predictive alerts, shared by every transport. */
export interface PredictiveAlertCaps {
  /** Minimum days between two predictive alerts to the same donor. */
  minIntervalDays: number;
  /** Maximum predictive alerts per donor inside the window. */
  maxPerWindow: number;
  windowDays: number;
}

export const PREDICTIVE_ALERT_CAPS: PredictiveAlertCaps = {
  minIntervalDays: 14,
  maxPerWindow: 2,
  windowDays: 30,
};

/** A YES/NO reply is only attached to a SENT alert from this many days back. */
export const PREDICTIVE_RESPONSE_WINDOW_DAYS = 7;

/**
 * A PENDING claim older than this is treated as a crashed sender and may be
 * reclaimed for a retry; a fresh PENDING claim is still in flight.
 */
export const PREDICTIVE_CLAIM_STALE_MINUTES = 15;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export interface BuildDemandForecastOptions {
  now?: number;
  horizonDays?: number;
  /** Earliest history to consider, in ms. Defaults to 365 days back. */
  lookbackDays?: number;
}

export function buildDemandForecast(
  history: DemandHistoryPoint[],
  options: BuildDemandForecastOptions = {},
): DemandForecast[] {
  const now = options.now ?? Date.now();
  const horizonDays = clamp(
    Math.round(options.horizonDays ?? FORECAST_DEFAULT_HORIZON_DAYS),
    1,
    30,
  );
  const lookbackMs =
    (options.lookbackDays ?? FORECAST_LOOKBACK_DAYS) * 86_400_000;
  const baselineStart = now - FORECAST_BASELINE_DAYS * 86_400_000;
  const recentStart = now - FORECAST_RECENT_DAYS * 86_400_000;
  const generatedAt = new Date(now).toISOString();

  const cells = new Map<string, DemandHistoryPoint[]>();
  for (const point of history) {
    const time = Date.parse(point.createdAt);
    if (!Number.isFinite(time) || time < now - lookbackMs || time > now) {
      continue;
    }
    const key = `${point.district.toLowerCase()}|${point.bloodGroup}`;
    const cell = cells.get(key) ?? [];
    cell.push(point);
    cells.set(key, cell);
  }

  const forecasts: DemandForecast[] = [];

  for (const points of cells.values()) {
    const district = points[0].district;
    const bloodGroup = points[0].bloodGroup;
    const sampleSize = points.length;

    const inBaseline = points.filter(
      (p) => Date.parse(p.createdAt) >= baselineStart,
    );
    const inRecent = points.filter(
      (p) => Date.parse(p.createdAt) >= recentStart,
    );

    const baselinePerDay = inBaseline.length / FORECAST_BASELINE_DAYS;
    const recentPerDay = inRecent.length / FORECAST_RECENT_DAYS;

    // Day-of-week seasonal index over the baseline window. Applied only
    // with enough samples; a thin cell keeps a neutral factor of 1.
    let seasonalFactor = 1;
    if (inBaseline.length >= 12 && baselinePerDay > 0) {
      const byWeekday = new Array<number>(7).fill(0);
      for (const point of inBaseline) {
        byWeekday[new Date(Date.parse(point.createdAt)).getUTCDay()] += 1;
      }
      const expectedPerWeekday =
        (inBaseline.length / FORECAST_BASELINE_DAYS) * 1; // per single weekday occurrence per day
      const indexes = byWeekday.map((count) => {
        // Each weekday occurs baselineDays/7 days in the window.
        const days = FORECAST_BASELINE_DAYS / 7;
        const rate = count / days;
        return expectedPerWeekday > 0 ? rate / expectedPerWeekday : 1;
      });
      let sum = 0;
      for (let d = 1; d <= horizonDays; d += 1) {
        const weekday = new Date(now + d * 86_400_000).getUTCDay();
        sum += indexes[weekday];
      }
      seasonalFactor = clamp(sum / horizonDays, 0.5, 2.5);
    }

    const blendedPerDay = 0.5 * baselinePerDay + 0.5 * recentPerDay;
    const predictedRaw = blendedPerDay * seasonalFactor * horizonDays;
    const predictedRequests = Math.round(predictedRaw);

    const avgUnits =
      inBaseline.length > 0
        ? inBaseline.reduce((sum, p) => sum + p.unitsNeeded, 0) /
          inBaseline.length
        : 1;
    const predictedUnits = Math.round(predictedRequests * avgUnits);

    const baselineHorizon = baselinePerDay * horizonDays;
    const spikeRatio =
      baselineHorizon > 0
        ? round2(predictedRaw / baselineHorizon)
        : predictedRequests;

    const confidence: DemandConfidence =
      sampleSize >= 20 ? "HIGH" : sampleSize >= 8 ? "MEDIUM" : "LOW";

    const isSpike =
      sampleSize >= FORECAST_MIN_SAMPLE_FOR_SPIKE &&
      predictedRequests >= FORECAST_MIN_PREDICTED_FOR_SPIKE &&
      spikeRatio >= FORECAST_SPIKE_RATIO;

    forecasts.push({
      district,
      bloodGroup,
      predictedRequests,
      predictedUnits,
      baselineRequestsPerWeek: round2(baselinePerDay * 7),
      recentRequestsPerWeek: round2(recentPerDay * 7),
      seasonalFactor: round2(seasonalFactor),
      spikeRatio,
      isSpike,
      sampleSize,
      confidence,
      horizonDays,
      generatedAt,
    });
  }

  forecasts.sort(
    (a, b) =>
      b.spikeRatio - a.spikeRatio ||
      b.predictedRequests - a.predictedRequests ||
      a.district.localeCompare(b.district) ||
      a.bloodGroup.localeCompare(b.bloodGroup),
  );
  return forecasts;
}
