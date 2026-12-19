import { getAlertDeliverySummary, getAnalyticsSummary, getImpactBreakdowns } from "@/server/db";
import { logCronRun } from "@/server/cron-runs";

const LAST_WEEKLY_IMPACT_KEY = "__ragatLiveLastWeeklyImpactWeek";

function globalString(key: string): string | undefined {
  const value = (globalThis as Record<string, unknown>)[key];
  return typeof value === "string" ? value : undefined;
}

function setGlobalString(key: string, value: string): void {
  (globalThis as Record<string, unknown>)[key] = value;
}

function webhookUrl(): string | null {
  return (
    process.env.COORDINATOR_WEBHOOK_URL?.trim() ||
    process.env.SLACK_WEBHOOK_URL?.trim() ||
    null
  );
}

function isoWeek(date: Date): string {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(
    ((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7,
  );
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export async function runWeeklyImpactCron(): Promise<{
  week: string;
  sent: boolean;
  summary: {
    requests: number;
    fulfilled: number;
    medianMinutesToFirstOffer: number | null;
    p90MinutesToFirstOffer: number | null;
    offersPerRequest: number | null;
    failedAlerts: number;
  };
}> {
  const week = isoWeek(new Date());
  if (globalString(LAST_WEEKLY_IMPACT_KEY) === week) {
    return {
      week,
      sent: false,
      summary: {
        requests: 0,
        fulfilled: 0,
        medianMinutesToFirstOffer: null,
        p90MinutesToFirstOffer: null,
        offersPerRequest: null,
        failedAlerts: 0,
      },
    };
  }

  const { listLatestCronRuns } = await import("@/server/db");
  const previous = (await listLatestCronRuns()).find(
    (run) => run.job === "weekly-impact" && run.status === "SUCCESS",
  );
  if (previous && isoWeek(new Date(previous.ranAt)) === week) {
    setGlobalString(LAST_WEEKLY_IMPACT_KEY, week);
    return {
      week,
      sent: false,
      summary: {
        requests: 0,
        fulfilled: 0,
        medianMinutesToFirstOffer: null,
        p90MinutesToFirstOffer: null,
        offersPerRequest: null,
        failedAlerts: 0,
      },
    };
  }

  const [analytics, impact, alerts] = await Promise.all([
    getAnalyticsSummary(),
    getImpactBreakdowns(),
    getAlertDeliverySummary().catch(() => null),
  ]);

  const summary = {
    requests: analytics.requests.total,
    fulfilled: analytics.requests.fulfilled,
    medianMinutesToFirstOffer: analytics.responseTime.medianMinutesToFirstOffer,
    p90MinutesToFirstOffer: analytics.responseTime.p90MinutesToFirstOffer,
    offersPerRequest: analytics.offers.perRequest,
    failedAlerts: alerts?.failed ?? 0,
  };

  const url = webhookUrl();
  let sent = false;
  if (url) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text: `RagatLive weekly impact (${week}): ${summary.requests} requests, ${summary.fulfilled} fulfilled, median first offer ${summary.medianMinutesToFirstOffer ?? "n/a"} min, p90 ${summary.p90MinutesToFirstOffer ?? "n/a"} min, ${summary.offersPerRequest ?? "n/a"} offers/request, ${summary.failedAlerts} failed alerts. Top urgency: ${impact.byUrgency[0]?.name ?? "n/a"}.`,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      sent = response.ok;
    } catch {
      sent = false;
    }
  }

  await logCronRun("weekly-impact", "SUCCESS", {
    week,
    sent,
    ...summary,
  });
  setGlobalString(LAST_WEEKLY_IMPACT_KEY, week);

  return { week, sent, summary };
}
