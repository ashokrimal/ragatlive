import { NextResponse } from "next/server";
import { checkCronAuth } from "@/server/auth/cron";
import { logCronRun } from "@/server/cron-runs";
import { runMonitoringCron } from "@/server/monitoring";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = checkCronAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const result = await runMonitoringCron();
    console.info(
      `[ragatlive] monitoring: ${result.summary.alertsFailed} failed alerts, daily summary ${result.dailySummarySent ? "sent" : "skipped"}`,
    );
    await logCronRun("monitoring", "SUCCESS", {
      requestsCreated: result.summary.requestsCreated,
      requestsActive: result.summary.requestsActive,
      alertsSent: result.summary.alertsSent,
      alertsFailed: result.summary.alertsFailed,
      offers: result.summary.offers,
      fulfilled: result.summary.fulfilled,
      failedAlertsNotified: result.failedAlertsNotified,
      dailySummarySent: result.dailySummarySent,
    });
    return NextResponse.json(
      { ok: true, ...result, ranAt: new Date().toISOString() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[ragatlive] monitoring failed", (error as Error).message);
    await logCronRun("monitoring", "FAILED", {
      error: (error as Error).message,
    });
    return NextResponse.json(
      { ok: false, error: "Monitoring failed." },
      { status: 503 },
    );
  }
}

export const POST = GET;