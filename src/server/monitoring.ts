import {
  getAnalyticsSummary,
  getAlertDeliverySummary,
  listFailedDonorAlerts,
  listLatestCronRuns,
} from "@/server/db";

const FAILED_NOTIFICATION_INTERVAL_MS = 60 * 60 * 1000;
const LAST_FAILED_NOTIFICATION_KEY = "__ragatLiveLastFailedAlertNotificationAt";
const LAST_DAILY_SUMMARY_KEY = "__ragatLiveLastDailySummaryAt";

export interface MonitoringFailedAlert {
  shortCode: string | null;
  channel: string;
  error: string | null;
}

export interface MonitoringSummary {
  requestsCreated: number;
  requestsActive: number;
  alertsSent: number;
  alertsFailed: number;
  offers: number;
  fulfilled: number;
  failedAlerts: MonitoringFailedAlert[];
}

export interface MonitoringNotificationResult {
  failedAlertsNotified: boolean;
  dailySummarySent: boolean;
}

function webhookUrl(): string | null {
  return (
    process.env.COORDINATOR_WEBHOOK_URL?.trim() ||
    process.env.SLACK_WEBHOOK_URL?.trim() ||
    null
  );
}

function globalNumber(key: string): number | undefined {
  const value = (globalThis as Record<string, unknown>)[key];
  return typeof value === "number" ? value : undefined;
}

function setGlobalNumber(key: string, value: number): void {
  (globalThis as Record<string, unknown>)[key] = value;
}

function globalString(key: string): string | undefined {
  const value = (globalThis as Record<string, unknown>)[key];
  return typeof value === "string" ? value : undefined;
}

function setGlobalString(key: string, value: string): void {
  (globalThis as Record<string, unknown>)[key] = value;
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

async function lastMonitoringRun(): Promise<{
  ranAt: string;
  failedAlertsNotified: boolean;
  dailySummarySent: boolean;
} | null> {
  try {
    const runs = await listLatestCronRuns();
    const run = runs.find(
      (item) => item.job === "monitoring" && item.status === "SUCCESS",
    );
    if (!run) return null;
    return {
      ranAt: run.ranAt,
      failedAlertsNotified: run.summary?.failedAlertsNotified === true,
      dailySummarySent: run.summary?.dailySummarySent === true,
    };
  } catch {
    return null;
  }
}

export async function getMonitoringSummary(): Promise<MonitoringSummary> {
  const [analytics, delivery, failed] = await Promise.all([
    getAnalyticsSummary(),
    getAlertDeliverySummary(),
    listFailedDonorAlerts(10),
  ]);

  return {
    requestsCreated: analytics.requests.total,
    requestsActive: analytics.requests.active,
    alertsSent: delivery.sent,
    alertsFailed: delivery.failed,
    offers: analytics.responseTime.requestsWithOffer,
    fulfilled: analytics.requests.fulfilled,
    failedAlerts: failed.map((item) => ({
      shortCode: item.shortCode,
      channel: item.channel,
      error: item.error || item.deliveryError || item.lastRetryError,
    })),
  };
}

export async function sendFailedAlertNotification(
  summary: MonitoringSummary,
): Promise<boolean> {
  if (summary.alertsFailed === 0) return false;

  const now = Date.now();
  const last = globalNumber(LAST_FAILED_NOTIFICATION_KEY);
  if (last !== undefined && now - last < FAILED_NOTIFICATION_INTERVAL_MS) {
    return false;
  }

  const previous = await lastMonitoringRun();
  if (
    previous?.failedAlertsNotified &&
    now - Date.parse(previous.ranAt) < FAILED_NOTIFICATION_INTERVAL_MS
  ) {
    return false;
  }

  const url = webhookUrl();
  if (!url) return false;

  const lines = summary.failedAlerts.map((item) => {
    const code = item.shortCode ?? "unknown";
    const error = item.error ?? "unknown error";
    return `${code} (${item.channel}): ${error}`;
  });

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        text: `RagatLive monitoring: ${summary.alertsFailed} failed donor alert(s). ${lines.join("; ")}`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return false;
    setGlobalNumber(LAST_FAILED_NOTIFICATION_KEY, now);
    return true;
  } catch {
    return false;
  }
}

export async function sendDailySummary(
  summary: MonitoringSummary,
): Promise<boolean> {
  const day = todayUtc();
  if (globalString(LAST_DAILY_SUMMARY_KEY) === day) return false;

  const previous = await lastMonitoringRun();
  if (
    previous?.dailySummarySent &&
    previous.ranAt.slice(0, 10) === day
  ) {
    return false;
  }

  const url = webhookUrl();
  if (!url) return false;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        text: `RagatLive daily summary (${day}): ${summary.requestsCreated} requests, ${summary.requestsActive} active, ${summary.alertsSent} alerts sent, ${summary.alertsFailed} alerts failed, ${summary.offers} requests with offers, ${summary.fulfilled} fulfilled.`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return false;
    setGlobalString(LAST_DAILY_SUMMARY_KEY, day);
    return true;
  } catch {
    return false;
  }
}

export async function runMonitoringCron(): Promise<{
  summary: MonitoringSummary;
  failedAlertsNotified: boolean;
  dailySummarySent: boolean;
}> {
  const summary = await getMonitoringSummary();
  const failedAlertsNotified = await sendFailedAlertNotification(summary);
  const dailySummarySent = await sendDailySummary(summary);
  return { summary, failedAlertsNotified, dailySummarySent };
}